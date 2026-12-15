import { filteredIds } from "@/stores/jad_store.ts";
import { createTypesenseClient } from "@/lib/search/create-typesense-client.js";
import {
  LIST_FILTERS,
  HIERARCHY_SEPARATOR,
} from "@/lib/search/filter-config.ts";
import { sortByFor } from "@/lib/search/sort-config.ts";
import type {
  DateRange,
  Filters,
  FilterOperator,
  ListKey,
  OperatorKey,
} from "@/types/store";

// ---------- Types ----------
export interface FacetCount {
  value: string;
  count: number;
}

export interface FacetResponse {
  found?: number;
  facet_counts?: { field_name: string; counts: FacetCount[] }[];
}

// for the hierarchical filters

interface ValueGroup {
  field: string;
  values: string[];
}

// One entry of the hits list (only the fields we ask Typesense for).
// It is a `type`, not an `interface`, so it fits the Typesense client's generic.
export type Hit = {
  id: string;
  title?: string;
  full_text?: string;
  position_in_work?: string | number;
  work?: {
    title?: string;
    author?: { name?: string }[];
    date?: { value?: string }[];
  }[];
};

// A hit as the results list needs it
export type ResultHit = Hit & {
  snippet: string | null; // text around the match, with <mark> tags
  normalizedMatch: boolean; // true if the match was found in search_text
};
// "ids":  load ALL matching ids (for the graph)
// "hits": load ONE page of full hits (for the results list)
export type SearchOptions =
  | { mode: "ids" }
  | { mode: "hits"; page?: number; perPage?: number };

export interface SearchResult {
  response: FacetResponse;
  found: number;
  ids: string[]; // filled in mode "ids"
  hits: ResultHit[]; // filled in mode "hits"
}

// ---------- Constants ----------
const client = createTypesenseClient();
const COLLECTION = "JAD-temp";
const PER_PAGE = 250; // Typesense maximum (ids mode)
const HITS_PER_PAGE = 10;
const HIT_FIELDS = "id,title,full_text,position_in_work,work";
const QUERY_BY = "full_text,search_text";
const QUERY_BY_WEIGHTS = "2,1";

const DATE_FROM_FIELD = "work_date_not_before"; // start of the work's dating
const DATE_TO_FIELD = "work_date_not_after"; // end of the work's dating

// Level-1 field of the hierarchical filters, by store key
const CHILD_FIELD = Object.fromEntries(
  LIST_FILTERS.filter((f) => f.childFacet).map((f) => [f.key, f.childFacet]),
) as Partial<Record<ListKey, string>>;

// Store key -> Typesense field name.
// There are common filters (in filter-config.ts) and two special:
export const FIELD_MAP = {
  rec_id: "rec_id",
  connectedness: "connectedness",
  ...Object.fromEntries(LIST_FILTERS.map((f) => [f.key, f.facet])),
} as Record<ListKey, string>;
// in diff places we use different filters -> compare,
// Only the fields that have a list in the UI need facet counts
const FACET_FIELDS = LIST_FILTERS.map((f) => f.facet).join(",");

let currentSearchToken = 0;

// ---------- Helpers ----------

/** Find one facet (e.g. "keywords") inside a Typesense response. */
export function getFacet(
  response: FacetResponse | null | undefined,
  name: string,
): FacetCount[] {
  return (
    response?.facet_counts?.find((f) => f.field_name === name)?.counts ?? []
  );
}

/** Fields without an operator (rec_id) behave like OR and are never excluded. */
function getMode(
  filters: Filters,
  key: ListKey,
): { operator: FilterOperator; exclude: boolean } {
  if (!(key in filters.operators)) return { operator: "OR", exclude: false };

  const k = key as OperatorKey;
  return { operator: filters.operators[k], exclude: filters.excludes[k] };
}

function escapeFilterValue(value: string): string {
  return `\`${String(value).replace(/`/g, "\\`")}\``;
}

/** Remove a filter completely. Useful when computing OR/NOT facet counts. */
export function removeFilter(filters: Filters, key: ListKey): Filters {
  return { ...filters, [key]: [] };
}

/** The text query part. Every search uses it, so the counts match the results. */
function queryParams(filters: Filters) {
  return {
    q: filters.query.trim() || "*",
    query_by: QUERY_BY,
    query_by_weights: QUERY_BY_WEIGHTS,
  };
}

function buildDateFilter({ from, to }: DateRange): string {
  const parts: string[] = [];

  // the work must not START after the end of the range...
  if (to !== null) parts.push(`${DATE_FROM_FIELD}:<=${to}`);

  // ...and must not END before the start of the range
  if (from !== null) parts.push(`${DATE_TO_FIELD}:>=${from}`);

  return parts.join(" && ");
}

/**
 * Sorts the selected values into groups, one group per Typesense field.
 * Plain filter:        one group.
 * Hierarchical filter: "Lk"           -> level-0 field
 *                      "Lk > 019|19"  -> level-1 field
 */
function groupValues(
  key: ListKey,
  fieldName: string,
  values: string[],
): ValueGroup[] {
  const childField = CHILD_FIELD[key];
  if (!childField) return [{ field: fieldName, values }];

  const isChild = (v: string) => v.includes(HIERARCHY_SEPARATOR);

  return [
    { field: fieldName, values: values.filter((v) => !isChild(v)) },
    { field: childField, values: values.filter(isChild) },
  ].filter((g) => g.values.length > 0);
}

/** One filter_by clause for a filter, from its groups and its mode. */
function buildListClause(
  groups: ValueGroup[],
  operator: FilterOperator,
  exclude: boolean,
): string {
  const list = (g: ValueGroup) => g.values.map(escapeFilterValue).join(",");

  // 1) NEGATION: none of the values may be present
  if (exclude) {
    return groups.map((g) => `${g.field}:!=[${list(g)}]`).join(" && ");
  }

  // 2) OR: ANY of the values (parentheses, because of the || between the groups)
  if (operator === "OR") {
    const parts = groups.map((g) => `${g.field}:=[${list(g)}]`);
    return parts.length > 1 ? `(${parts.join(" || ")})` : parts[0];
  }

  // 3) AND: ALL values (one condition per value)
  return groups
    .flatMap((g) => g.values.map((v) => `${g.field}:=${escapeFilterValue(v)}`))
    .join(" && ");
}

function buildFilterBy(
  filters: Filters,
  allowedIds: string[] = [],
): string | undefined {
  const clauses: string[] = [];

  if (allowedIds.length > 0) {
    clauses.push(`id:=[${allowedIds.map(escapeFilterValue).join(",")}]`);
  }

  for (const [key, fieldName] of Object.entries(FIELD_MAP) as [
    ListKey,
    string,
  ][]) {
    const values = filters[key];
    if (!values.length) continue;

    // connectedness is a special case: a number, "at least N"
    if (key === "connectedness") {
      clauses.push(`${fieldName}:>=${Number(values[0])}`);
      continue;
    }

    const { operator, exclude } = getMode(filters, key);
    clauses.push(
      buildListClause(groupValues(key, fieldName, values), operator, exclude),
    );
  }

  const dateClause = buildDateFilter(filters.dateRange);
  if (dateClause) clauses.push(dateClause);

  return clauses.length ? clauses.join(" && ") : undefined;
}

// ---------- Searches ----------

/**
 * general search: all matching ids go into the filteredIds store.
 * Returns the response of the first page (it holds the facet counts).
 */
export async function runSearch(
  filters: Filters,
): Promise<FacetResponse | null> {
  const result = await searchTypesense(filters);
  if (!result) return null;

  filteredIds.set(new Set(result.ids));
  return result.response;
}

/**
 * Raw Typesense search. Does NOT update stores.
 * Uses the stale-query token, so do not call it in parallel
 * with other searches (use fetchFacetsWithout for facets).
 *
 * mode "ids":  ALL matching ids + facet counts (for visualisaitons in dashboard)
 * mode "hits": ONE page of hits (+ facet counts on page 1) (for advacned search hits)
 */
export async function searchTypesense(
  filters: Filters,
  allowedIds: string[] = [],
  options: SearchOptions = { mode: "ids" },
): Promise<SearchResult | null> {
  const token = ++currentSearchToken;

  try {
    const base = {
      ...queryParams(filters),
      filter_by: buildFilterBy(filters, allowedIds),
      sort_by: sortByFor(filters.sort),
    };

    // ---------- mode "hits": one page with the fields for the list ----------
    if (options.mode === "hits") {
      const page = options.page ?? 1;

      const res = await typesenseSearch({
        ...base,
        per_page: options.perPage ?? HITS_PER_PAGE,
        page,
        include_fields: HIT_FIELDS,
        highlight_fields: "full_text,search_text",
        highlight_affix_num_tokens: 20, // words before and after the match
        snippet_threshold: 30, // longer texts get a snippet, shorter ones are shown whole
        ...(page === 1
          ? { facet_by: FACET_FIELDS, max_facet_values: 500 }
          : {}),
      });

      // stale query protection
      if (token !== currentSearchToken) return null;

      return {
        response: res,
        found: res.found ?? 0,
        ids: [],
        hits: (res.hits ?? []).map(toResultHit),
      };
    }

    // ---------- mode "ids": every matching id ----------
    const idsBase = { ...base, per_page: PER_PAGE, include_fields: "id" };

    // Page 1: ids AND facet counts
    const first = await typesenseSearch({
      ...idsBase,
      page: 1,
      facet_by: FACET_FIELDS,
      max_facet_values: 500,
    });

    if (token !== currentSearchToken) return null;

    const found = first.found ?? 0;
    const ids = (first.hits ?? []).map((h) => h.document.id);

    // Remaining pages: ids only, all at the same time
    const lastPage = Math.ceil(found / PER_PAGE);
    if (lastPage > 1) {
      const pages = await Promise.all(
        Array.from({ length: lastPage - 1 }, (_, i) =>
          typesenseSearch({ ...idsBase, page: i + 2 }),
        ),
      );

      if (token !== currentSearchToken) return null;

      for (const page of pages) {
        ids.push(...(page.hits ?? []).map((h) => h.document.id));
      }
    }

    return { response: first, found, ids, hits: [] };
  } catch (err) {
    console.error("Typesense search error:", err);
    return null;
  }
}

/**
 * Facet counts for ONE field, ignoring that field's own filter.
 * Does not use currentSearchToken, so it never cancels the main search.
 */

export async function fetchFacetsWithout(
  filters: Filters,
  key: OperatorKey,
  allowedIds: string[] = [],
): Promise<FacetCount[]> {
  const fieldName = FIELD_MAP[key];
  const filter_by = buildFilterBy(removeFilter(filters, key), allowedIds);

  try {
    const res = await typesenseSearch({
      ...queryParams(filters),
      filter_by,
      facet_by: fieldName,
      max_facet_values: 500,
      per_page: 0, // counts only, no documents
    });

    return getFacet(res, fieldName);
  } catch (err) {
    console.error("Typesense facet error:", err);
    return [];
  }
}

/** OR / NOT filters with a selection are counted WITHOUT their own filter. */
function needsOwnFacets(filters: Filters, key: OperatorKey): boolean {
  if (filters[key].length === 0) return false;

  const { operator, exclude } = getMode(filters, key);
  return operator === "OR" || exclude;
}

/**
 * Finds every list filter that needs its own facet query (it has selected
 * values AND is in OR or NOT mode) and fetches them all in parallel.
 * Returns an object like: { place: [{ value, count }, ...], ... }
 * Fields not in the result can use the facets from the main response.
 */
export async function fetchOwnFacets(
  filters: Filters,
  allowedIds: string[] = [],
): Promise<Partial<Record<OperatorKey, FacetCount[]>>> {
  const keys = LIST_FILTERS.map((f) => f.key).filter((key) =>
    needsOwnFacets(filters, key),
  );

  const results = await Promise.all(
    keys.map((key) => fetchFacetsWithout(filters, key, allowedIds)),
  );

  return Object.fromEntries(keys.map((key, i) => [key, results[i]]));
}

/** ALL options of every list filter: no filters, no query, no restriction. */
export async function fetchMasterFacets(): Promise<FacetResponse | null> {
  try {
    return await typesenseSearch({
      q: "*",
      query_by: QUERY_BY,
      facet_by: FACET_FIELDS,
      max_facet_values: 500,
      per_page: 0,
    });
  } catch (err) {
    console.error("Typesense master facet error:", err);
    return null;
  }
}

// helper to set the hits, mark if text from original or normalised
function toResultHit(h: { document: Hit; highlight?: unknown }): ResultHit {
  const hl = h.highlight as Record<string, { snippet?: string }> | undefined;
  const full = hl?.full_text?.snippet ?? "";
  const normalized = hl?.search_text?.snippet ?? "";

  if (full.includes("<mark>")) {
    return { ...h.document, snippet: full, normalizedMatch: false };
  }
  if (normalized.includes("<mark>")) {
    return { ...h.document, snippet: normalized, normalizedMatch: true };
  }
  // no text query, or no match: the component shows the start of full_text
  return { ...h.document, snippet: null, normalizedMatch: false };
}

/**
 * The chapters (level 1) of ONE book, with counts.
 *   filters = null: unfiltered, no query: every chapter that exists (for the master list)
 *   filters = ...:  counts under the current filters, query and allowed ids
 */
export async function fetchChildFacets(
  key: OperatorKey,
  parent: string,
  filters: Filters | null,
  allowedIds: string[] = [],
): Promise<FacetCount[]> {
  const childField = CHILD_FIELD[key];
  if (!childField) return [];

  const base = filters
    ? {
        ...queryParams(filters),
        filter_by: buildFilterBy(
          needsOwnFacets(filters, key) ? removeFilter(filters, key) : filters,
          allowedIds,
        ),
      }
    : { q: "*", query_by: QUERY_BY };

  try {
    const res = await typesenseSearch({
      ...base,
      facet_by: childField,
      // only facet values that contain the book name, e.g. "Lk > 019|19"
      facet_query: `${childField}:${parent}`,
      facet_query_num_typos: 0,
      max_facet_values: 250,
      per_page: 0,
    });

    // facet_query matches word by word. For "John" it also finds "1 John > 001|1",
    // so keep only values that really start with "John > "
    const prefix = `${parent}${HIERARCHY_SEPARATOR}`;
    return getFacet(res, childField).filter((c) => c.value.startsWith(prefix));
  } catch (err) {
    console.error("Typesense child facet error:", err);
    return [];
  }
}

/** Chapter counts of all open books: { bibl_ref: [{ value, count }, ...], ... } */
export async function fetchChildCounts(
  filters: Filters,
  expanded: Partial<Record<OperatorKey, string[]>>,
  allowedIds: string[] = [],
): Promise<Partial<Record<OperatorKey, FacetCount[]>>> {
  const keys = (Object.keys(expanded) as OperatorKey[]).filter(
    (key) => CHILD_FIELD[key] && (expanded[key]?.length ?? 0) > 0,
  );

  const lists = await Promise.all(
    keys.map(async (key) => {
      const perBook = await Promise.all(
        (expanded[key] ?? []).map((parent) =>
          fetchChildFacets(key, parent, filters, allowedIds),
        ),
      );
      return perBook.flat();
    }),
  );

  return Object.fromEntries(keys.map((key, i) => [key, lists[i]]));
}

interface RawResponse extends FacetResponse {
  hits?: { document: Hit; highlight?: unknown }[];
  error?: string;
}

/**
 * One search sent as multi_search (POST). The filter goes into the request
 * body, so a very long filter_by (a list of thousands of ids) still fits.
 */
async function typesenseSearch(
  params: Record<string, unknown>,
): Promise<RawResponse> {
  const { results } = await client.multiSearch.perform({
    searches: [{ collection: COLLECTION, ...params }],
  } as unknown as Parameters<typeof client.multiSearch.perform>[0]);

  const res = results[0] as unknown as RawResponse;
  // multi_search reports errors inside the result instead of throwing
  if (res.error) throw new Error(res.error);
  return res;
}
