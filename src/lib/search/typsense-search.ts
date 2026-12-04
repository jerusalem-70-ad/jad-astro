import { filteredIds } from "@/stores/jad_store.ts";
import { createTypesenseClient } from "@/lib/search/create-typesense-client.js";
import { LIST_FILTERS } from "@/lib/search/filter-config.ts";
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

type IdDoc = { id: string };

// Every search below only asks for the "id" field (include_fields: "id")
const documents = () => client.collections<IdDoc>(COLLECTION).documents();

// ---------- Constants ----------
const client = createTypesenseClient();
const COLLECTION = "JAD-temp";
const PER_PAGE = 250; // Typesense maximum

// Store key -> Typesense field name.
// The list filters come from filter-config.ts, only these two are special.
export const FIELD_MAP = {
  rec_id: "rec_id",
  connectedness: "connectedness",
  ...Object.fromEntries(LIST_FILTERS.map((f) => [f.key, f.facet])),
} as Record<ListKey, string>;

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

const DATE_FROM_FIELD = "work_date_not_before"; // start of the work's dating
const DATE_TO_FIELD = "work_date_not_after"; // end of the work's dating

function buildDateFilter({ from, to }: DateRange): string {
  const parts: string[] = [];

  // the work must not START after the end of the range...
  if (to !== null) parts.push(`${DATE_FROM_FIELD}:<=${to}`);

  // ...and must not END before the start of the range
  if (from !== null) parts.push(`${DATE_TO_FIELD}:>=${from}`);

  return parts.join(" && ");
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
    const formatted = values.map(escapeFilterValue);

    // 1) NEGATION: field must NOT be any of these values
    if (exclude) {
      clauses.push(`${fieldName}:!=[${formatted.join(",")}]`);
      continue;
    }

    // 2) OR: field matches ANY of the values
    if (operator === "OR") {
      clauses.push(`${fieldName}:=[${formatted.join(",")}]`);
      continue;
    }

    // 3) AND: field must match ALL values (one condition per value)
    clauses.push(formatted.map((v) => `${fieldName}:=${v}`).join(" && "));
  }

  const dateClause = buildDateFilter(filters.dateRange);
  if (dateClause) clauses.push(dateClause);

  return clauses.length ? clauses.join(" && ") : undefined;
}

// ---------- Searches ----------

/**
 * Main search used for results + graph updates.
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
 * Raw Typesense search: all matching ids + facet counts.
 * Does NOT update stores.
 * Uses the stale-query token, so do not call it in parallel
 * with other searches (use fetchFacetsWithout for facets).
 */
export async function searchTypesense(
  filters: Filters,
  allowedIds: string[] = [],
): Promise<{ response: FacetResponse; ids: string[] } | null> {
  const token = ++currentSearchToken;

  try {
    const filter_by = buildFilterBy(filters, allowedIds);
    const base = {
      q: "*",
      query_by: "search_text",
      filter_by,
      per_page: PER_PAGE,
      include_fields: "id",
    };

    // Page 1: ids AND facet counts
    const first = await documents().search({
      ...base,
      page: 1,
      facet_by: FACET_FIELDS,
      max_facet_values: 500,
    });

    // stale query protection
    if (token !== currentSearchToken) return null;

    const ids = (first.hits ?? []).map((h) => h.document.id);

    // Remaining pages: ids only (the facets are the same on every page),
    // and all pages at the same time
    const lastPage = Math.ceil((first.found ?? 0) / PER_PAGE);
    if (lastPage > 1) {
      const pages = await Promise.all(
        Array.from({ length: lastPage - 1 }, (_, i) =>
          documents().search({ ...base, page: i + 2 }),
        ),
      );

      if (token !== currentSearchToken) return null;

      for (const page of pages) {
        ids.push(...(page.hits ?? []).map((h) => h.document.id));
      }
    }

    return { response: first, ids };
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
): Promise<FacetCount[]> {
  const fieldName = FIELD_MAP[key];
  const filter_by = buildFilterBy(removeFilter(filters, key));

  try {
    const res = await client.collections(COLLECTION).documents().search({
      q: "*",
      query_by: "search_text",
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

/**
 * Finds every list filter that needs its own facet query (it has selected
 * values AND is in OR or NOT mode) and fetches them all in parallel.
 * Returns an object like: { place: [{ value, count }, ...], ... }
 * Fields not in the result can use the facets from the main response.
 */
export async function fetchOwnFacets(
  filters: Filters,
): Promise<Partial<Record<OperatorKey, FacetCount[]>>> {
  const keys = LIST_FILTERS.map((f) => f.key).filter((key) => {
    if (filters[key].length === 0) return false;

    const { operator, exclude } = getMode(filters, key);
    return operator === "OR" || exclude;
  });

  const results = await Promise.all(
    keys.map((key) => fetchFacetsWithout(filters, key)),
  );

  return Object.fromEntries(keys.map((key, i) => [key, results[i]]));
}
