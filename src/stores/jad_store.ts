import { writable } from "svelte/store";
import type {
  Filters,
  ListKey,
  OperatorKey,
  FilterMode,
  DateRange,
} from "@/types/store";
import type { SortKey } from "@/lib/search/sort-config";
import type { GraphNode, GraphLink } from "@/types/index";

// ---------- Other stores ----------
// for selecting node and visualisation of connected one in the graph
export const selectedJadId = writable<string | null>(null);
export const filteredIds = writable<Set<string>>(new Set());
export const dataPassagesGraph = writable<{
  nodes: GraphNode[];
  links: GraphLink[];
}>({
  nodes: [],
  links: [],
});

// In dashboard we show only one visualization in the center, the others as cards on the right
export const selectedViz = writable<string>("timeline");

// ---------- Filters ----------
export const defaultFilters: Filters = {
  authors: [],
  works: [],
  genres: [],
  keywords: [],
  place: [],
  century: [],
  lit_ref: [],
  bibl_ref: [],
  comm_bible: [],
  manuscripts: [],
  rec_id: [],
  clusters: [],
  status: [],
  connectedness: [],
  query: "",
  sort: "id",
  dateRange: { from: null, to: null },
  operators: {
    authors: "OR",
    works: "OR",
    genres: "OR",
    keywords: "OR",
    place: "OR",
    century: "OR",
    lit_ref: "OR",
    bibl_ref: "OR",
    comm_bible: "OR",
    manuscripts: "OR",
    clusters: "OR",
    status: "OR",
    connectedness: "OR",
  },
  excludes: {
    authors: false,
    works: false,
    genres: false,
    keywords: false,
    place: false,
    century: false,
    lit_ref: false,
    bibl_ref: false,
    comm_bible: false,
    manuscripts: false,
    status: false,
    clusters: false,
    connectedness: false,
  },
};

export const filters = writable<Filters>(structuredClone(defaultFilters));

// ---------- Actions ----------
// Components call these instead of calling filters.update() themselves,
// so only this file needs to know what the store looks like inside.

export function setQuery(query: string) {
  filters.update((f) => ({ ...f, query }));
}

export function setSort(sort: SortKey) {
  filters.update((f) => ({ ...f, sort }));
}

/** Add the value if it is not selected, remove it if it is. */
export function toggleValue(field: ListKey, value: string) {
  filters.update((f) => ({
    ...f,
    [field]: f[field].includes(value)
      ? f[field].filter((v) => v !== value)
      : [...f[field], value].sort(),
  }));
}

/** Replace all values of a field (used by filter-id). An empty array removes the filter. */
export function setValues(field: ListKey, values: string[]) {
  filters.update((f) => ({ ...f, [field]: values }));
}

/** OR / AND set the operator and switch NOT off. NOT toggles exclusion on and off. */
export function setMode(field: OperatorKey, mode: FilterMode) {
  filters.update((f) => {
    if (mode === "NOT") {
      return {
        ...f,
        excludes: { ...f.excludes, [field]: !f.excludes[field] },
      };
    }
    return {
      ...f,
      operators: { ...f.operators, [field]: mode },
      excludes: { ...f.excludes, [field]: false },
    };
  });
}

export function setDateRange(range: DateRange) {
  filters.update((f) => ({ ...f, dateRange: range }));
}

export function resetFilters() {
  filters.set(structuredClone(defaultFilters));
}
