import { derived, get, writable } from "svelte/store";
import { filters, filteredIds } from "@/stores/jad_store.ts";
import { LIST_FILTERS } from "@/lib/search/filter-config.ts";
import {
  searchTypesense,
  fetchOwnFacets,
  getFacet,
} from "@/lib/search/typsense-search.ts";
import type { ResultHit } from "@/lib/search/typsense-search.ts";
import type { Filters, OperatorKey } from "@/types/store";

// ---------- Types ----------
export type FacetItem = { name: string };
export type CountMap = Record<string, number>;

export interface ResultsState {
  hits: ResultHit[]; // the hits loaded so far (all pages together)
  found: number; // how many passages match in total
  page: number; // last page that was loaded
  loading: boolean; // a new search is running
  loadingMore: boolean; // "load more" is running
}

// ---------- Stores (the components only READ these) ----------

// All options of each filter, filled once and then kept
export const masterLists = writable<Partial<Record<OperatorKey, FacetItem[]>>>(
  {},
);

// How many results each option has right now
export const facetCounts = writable<Partial<Record<OperatorKey, CountMap>>>({});

export const results = writable<ResultsState>({
  hits: [],
  found: 0,
  page: 1,
  loading: true, // true until the first search is done, so "no results" is not shown too early
  loadingMore: false,
});

// Only meaningful for pages that show hits (not for the dashboard, which collects ids)
export const hasMore = derived(results, (r) => r.hits.length < r.found);

// ---------- The search itself ----------
const QUERY_DEBOUNCE_MS = 250;

let runToken = 0; // every new search gets a number, so old answers can be ignored
let stopCurrent: (() => void) | null = null;

export interface StartOptions {
  /** true: load ALL matching ids into filteredIds (dashboard / graph).
   *  false: load pages of hits for a results list. */
  collectIds?: boolean;
}

/**
 * Starts searching whenever the filters store changes.
 * Returns a function that stops it again.
 * Call it once per page (SearchController does this).
 */
export function startSearch({
  collectIds = false,
}: StartOptions = {}): () => void {
  if (stopCurrent) {
    console.warn(
      "startSearch: already running. Use only one <SearchController> per page.",
    );
    return () => {};
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastQuery: string | null = null;

  const unsubscribe = filters.subscribe((f) => {
    clearTimeout(timer);

    // Typing in the text box waits a moment, clicks on filters run at once
    const queryChanged = lastQuery !== null && f.query !== lastQuery;
    lastQuery = f.query;

    if (queryChanged) {
      timer = setTimeout(() => run(f, collectIds), QUERY_DEBOUNCE_MS);
    } else {
      run(f, collectIds);
    }
  });

  stopCurrent = () => {
    clearTimeout(timer);
    unsubscribe();
    runToken++; // answers that are still on the way are ignored
    stopCurrent = null;
  };

  return stopCurrent;
}

async function run(f: Filters, collectIds: boolean) {
  const token = ++runToken;
  results.update((r) => ({ ...r, loading: true, loadingMore: false }));

  // The two requests don't depend on each other, so run them at the same time
  const [result, own] = await Promise.all([
    searchTypesense(f, [], collectIds ? { mode: "ids" } : { mode: "hits" }),
    fetchOwnFacets(f), // counts for OR / NOT fields that have a selection
  ]);

  // A newer search has started in the meantime: this answer is old, drop it
  if (token !== runToken) return;

  // Error (already logged in typsense-search.ts)
  if (!result) {
    results.update((r) => ({ ...r, loading: false }));
    return;
  }

  // ----- facet counts + master lists -----
  const nextCounts: Partial<Record<OperatorKey, CountMap>> = {};
  const nextMaster = { ...get(masterLists) };

  for (const { key, facet } of LIST_FILTERS) {
    // Own facets if this field has them, otherwise the main response
    const list = own[key] ?? getFacet(result.response, facet);

    nextCounts[key] = Object.fromEntries(list.map((c) => [c.value, c.count]));

    // Master list: only filled the first time, sorted by count
    if (!nextMaster[key]?.length) {
      nextMaster[key] = [...list]
        .sort((a, b) => b.count - a.count)
        .map((c) => ({ name: c.value }));
    }
  }

  facetCounts.set(nextCounts);
  masterLists.set(nextMaster);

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

/** Loads the next page of hits (infinite scroll / "Load more" button). */
export async function loadMore() {
  const current = get(results);
  if (
    current.loading ||
    current.loadingMore ||
    current.hits.length >= current.found
  )
    return;

  const token = runToken; // remember which search this belongs to
  results.update((r) => ({ ...r, loadingMore: true }));

  const next = await searchTypesense(get(filters), [], {
    mode: "hits",
    page: current.page + 1,
  });

  // The filters changed while we were loading: these hits belong to an old search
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
