import { derived, get, writable } from "svelte/store";
import { filters, filteredIds } from "@/stores/jad_store.ts";
import { LIST_FILTERS } from "@/lib/search/filter-config.ts";
import {
  searchTypesense,
  fetchOwnFacets,
  fetchMasterFacets,
  fetchChildFacets,
  fetchChildCounts,
  getFacet,
} from "@/lib/search/typsense-search.ts";
import type { ResultHit } from "@/lib/search/typsense-search.ts";
import type { Filters, OperatorKey } from "@/types/store";

// ---------- Types ----------
export type FacetItem = { name: string };
export type CountMap = Record<string, number>;

export interface ResultsState {
  hits: ResultHit[];
  found: number;
  page: number;
  loading: boolean;
  loadingMore: boolean;
}

// ---------- Stores (the components only READ these) ----------

// All options of each filter. For hierarchical filters the chapters
// ("Lk > 019|19") are added here when their book is opened.
export const masterLists = writable<Partial<Record<OperatorKey, FacetItem[]>>>(
  {},
);

// How many results each option has right now (books AND the chapters of open books)
export const facetCounts = writable<Partial<Record<OperatorKey, CountMap>>>({});

// Which books are open in the hierarchical filters: { bibl_ref: ["Lk"] }
export const expanded = writable<Partial<Record<OperatorKey, string[]>>>({});

export const results = writable<ResultsState>({
  hits: [],
  found: 0,
  page: 1,
  loading: true,
  loadingMore: false,
});

export const hasMore = derived(results, (r) => r.hits.length < r.found);

/**
 * Restricts every search to these passage ids (used by the linguistic search).
 *   null    = no restriction (all normal pages)
 *   []      = nothing is allowed (before the first NoSketch search): all counts are 0
 *   [a, b]  = only these passages
 */
export const allowedIds = writable<string[] | null>(null);

// store for noske to write the text query to be read from current filters
export const noskeQuery = writable<{ type: string; query: string } | null>(
  null,
);

// ---------- The search itself ----------
const QUERY_DEBOUNCE_MS = 250;

let runToken = 0;
let stopCurrent: (() => void) | null = null;

// "key|book" of the books whose chapters are already in masterLists
const loadedBranches = new Set<string>();

export interface StartOptions {
  /** true: load ALL matching ids into filteredIds (dashboard, linguistic search).
   *  false: load pages of hits for a results list. */
  collectIds?: boolean;
}

export function startSearch({
  collectIds = false,
}: StartOptions = {}): () => void {
  if (stopCurrent) {
    console.warn(
      "startSearch: already running. Use only one <SearchController> per page.",
    );
    return () => {};
  }

  loadedBranches.clear();
  expanded.set({});
  loadMasterLists();

  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastQuery: string | null = null;

  // Searches again when the filters OR the allowed ids change
  const unsubscribe = derived([filters, allowedIds], ([f, ids]) => ({
    f,
    ids,
  })).subscribe(({ f, ids }) => {
    clearTimeout(timer);

    const queryChanged = lastQuery !== null && f.query !== lastQuery;
    lastQuery = f.query;

    if (queryChanged) {
      timer = setTimeout(() => run(f, ids, collectIds), QUERY_DEBOUNCE_MS);
    } else {
      run(f, ids, collectIds);
    }
  });

  stopCurrent = () => {
    clearTimeout(timer);
    unsubscribe();
    runToken++;
    stopCurrent = null;
  };

  return stopCurrent;
}

async function loadMasterLists() {
  const response = await fetchMasterFacets();
  if (!response) return;

  const next: Partial<Record<OperatorKey, FacetItem[]>> = {};
  for (const { key, facet } of LIST_FILTERS) {
    next[key] = [...getFacet(response, facet)]
      .sort((a, b) => b.count - a.count)
      .map((c) => ({ name: c.value }));
  }
  masterLists.set(next);
}

async function run(f: Filters, ids: string[] | null, collectIds: boolean) {
  const token = ++runToken;

  // Nothing is allowed (no NoSketch search yet, or it found nothing):
  // no need to ask Typesense, the answer is "nothing"
  if (ids !== null && ids.length === 0) {
    facetCounts.set({});
    if (collectIds) filteredIds.set(new Set());
    results.set({
      hits: [],
      found: 0,
      page: 1,
      loading: false,
      loadingMore: false,
    });
    return;
  }

  results.update((r) => ({ ...r, loading: true, loadingMore: false }));

  const allowed = ids ?? [];

  const [result, own, children] = await Promise.all([
    searchTypesense(
      f,
      allowed,
      collectIds ? { mode: "ids" } : { mode: "hits" },
    ),
    fetchOwnFacets(f, allowed),
    fetchChildCounts(f, get(expanded), allowed), // chapters of the open books
  ]);

  if (token !== runToken) return;

  if (!result) {
    results.update((r) => ({ ...r, loading: false }));
    return;
  }

  // ----- facet counts -----
  const nextCounts: Partial<Record<OperatorKey, CountMap>> = {};
  for (const { key, facet } of LIST_FILTERS) {
    const list = [
      ...(own[key] ?? getFacet(result.response, facet)),
      ...(children[key] ?? []),
    ];
    nextCounts[key] = Object.fromEntries(list.map((c) => [c.value, c.count]));
  }
  facetCounts.set(nextCounts);

  // ----- the results -----
  if (collectIds) filteredIds.set(new Set(result.ids));

  results.set({
    hits: result.hits,
    found: result.found,
    page: 1,
    loading: false,
    loadingMore: false,
  });
}

// Clear Noske search
export function clearNoskeQuery() {
  allowedIds.set(null); // null = no restriction
  noskeQuery.set(null);
}

// ---------- Hierarchical filters: open and close a book ----------

/** Chapters of one book into the master list (once). */
async function ensureChapters(key: OperatorKey, parent: string) {
  const id = `${key}|${parent}`;
  if (loadedBranches.has(id)) return;
  loadedBranches.add(id); // before the request, so a double click doesn't ask twice

  const chapters = await fetchChildFacets(key, parent, null);
  if (chapters.length === 0) {
    loadedBranches.delete(id); // error or empty: allow a retry
    return;
  }

  masterLists.update((m) => ({
    ...m,
    [key]: [...(m[key] ?? []), ...chapters.map((c) => ({ name: c.value }))],
  }));
}

/** Opens or closes a book. Opening loads its chapters and their counts. */
export async function toggleBranch(key: OperatorKey, parent: string) {
  const open = get(expanded)[key] ?? [];

  if (open.includes(parent)) {
    expanded.update((e) => ({ ...e, [key]: open.filter((p) => p !== parent) }));
    return;
  }

  expanded.update((e) => ({ ...e, [key]: [...open, parent] }));

  const token = runToken; // a newer search will count this book itself, so ours is dropped
  const ids = get(allowedIds);
  const noCounts = ids !== null && ids.length === 0; // nothing allowed: all counts are 0

  const [, counts] = await Promise.all([
    ensureChapters(key, parent),
    noCounts
      ? Promise.resolve([])
      : fetchChildFacets(key, parent, get(filters), ids ?? []),
  ]);

  if (token !== runToken) return;

  facetCounts.update((all) => ({
    ...all,
    [key]: {
      ...(all[key] ?? {}),
      ...Object.fromEntries(counts.map((c) => [c.value, c.count])),
    },
  }));
}

/** Loads the next page of hits ("Show more results"). */
export async function loadMore() {
  const current = get(results);
  if (
    current.loading ||
    current.loadingMore ||
    current.hits.length >= current.found
  )
    return;

  const token = runToken;
  results.update((r) => ({ ...r, loadingMore: true }));

  const next = await searchTypesense(get(filters), get(allowedIds) ?? [], {
    mode: "hits",
    page: current.page + 1,
  });

  if (token !== runToken) return;

  if (!next) {
    results.update((r) => ({ ...r, loadingMore: false }));
    return;
  }

  results.update((r) => ({
    ...r,
    hits: [...r.hits, ...next.hits],
    page: r.page + 1,
    loadingMore: false,
  }));
}
