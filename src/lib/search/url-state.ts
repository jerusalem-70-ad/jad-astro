import { withBasePath } from "@/lib/withBasePath";
import { LIST_FILTERS } from "@/lib/search/filter-config.ts";
import { SORT_OPTIONS, type SortKey } from "@/lib/search/sort-config.ts";
import {
  defaultFilters,
  filters,
  resetFilters,
  setDateRange,
  setMode,
  setQuery,
  setSort,
  setValues,
} from "@/stores/jad_store.ts";
import type { Filters, ListKey } from "@/types/store.ts";

// every filter whose value is a list (derived from the defaults, so nothing to maintain)
const LIST_KEYS = (Object.keys(defaultFilters) as (keyof Filters)[]).filter(
  (k) => Array.isArray(defaultFilters[k]),
) as ListKey[];
const SORT_KEYS = new Set<string>(SORT_OPTIONS.map((o) => o.key));

const toYear = (s: string | null) => {
  const n = Number(s);
  return s !== null && s !== "" && Number.isInteger(n) ? n : null;
};

// ---------- store -> URL ----------
export function filtersToParams(f: Filters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.query.trim()) p.set("q", f.query.trim());
  if (f.sort !== defaultFilters.sort) p.set("sort", f.sort);
  if (f.dateRange.from !== null) p.set("from", String(f.dateRange.from));
  if (f.dateRange.to !== null) p.set("to", String(f.dateRange.to));
  for (const key of LIST_KEYS) for (const v of f[key]) p.append(key, v);
  for (const { key } of LIST_FILTERS) {
    if (f.operators[key] !== "OR") p.set(`op_${key}`, f.operators[key]);
    if (f.excludes[key]) p.set(`not_${key}`, "1");
  }
  return p;
}

export function advancedSearchUrl(partial: Partial<Record<ListKey, string[]>>) {
  const p = new URLSearchParams();
  for (const [key, values] of Object.entries(partial))
    for (const v of values ?? []) p.append(key, v);
  return `${withBasePath("/advanced-search")}?${p}`;
}

// ---------- URL -> store (call once, before the controller starts) ----------
export function applyUrlFilters(search?: string) {
  if (typeof window === "undefined") return; // server render
  const p = new URLSearchParams(search ?? window.location.search);
  if (![...p.keys()].length) return;

  resetFilters(); // the URL wins over leftovers
  const q = p.get("q");
  if (q) setQuery(q);
  const sort = p.get("sort");
  if (sort && SORT_KEYS.has(sort)) setSort(sort as SortKey);
  const from = toYear(p.get("from"));
  const to = toYear(p.get("to"));
  if (from !== null || to !== null) setDateRange({ from, to });

  for (const key of LIST_KEYS) {
    const values = p.getAll(key);
    if (values.length) setValues(key, values);
  }
  for (const { key } of LIST_FILTERS) {
    if (p.get(`op_${key}`) === "AND") setMode(key, "AND"); // turns NOT off
    if (p.get(`not_${key}`) === "1") setMode(key, "NOT"); // so NOT comes second
  }
}

// ---------- keep the address bar in sync ----------
export function startUrlSync() {
  const path = window.location.pathname; // the page that owns this sync
  let timer: ReturnType<typeof setTimeout>;

  const unsubscribe = filters.subscribe((f) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (window.location.pathname !== path) return; // we already navigated away
      const qs = filtersToParams(f).toString();
      const url = path + (qs ? `?${qs}` : "") + window.location.hash;
      history.replaceState(history.state, "", url);
    }, 300);
  });

  return () => {
    clearTimeout(timer);
    unsubscribe();
  };
}
