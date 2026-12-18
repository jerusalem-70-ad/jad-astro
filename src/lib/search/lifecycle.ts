//script to decide when filter store is to be reset and when to keep
import { withBasePath } from "@/lib/withBasePath";
import { filteredIds, resetFilters } from "@/stores/jad_store.ts";
import { allowedIds, noskeQuery } from "@/lib/search/search-state.ts";

const clean = (p: string) => p.replace(/\/$/, "");

// adapt these paths to your site
const DASHBOARD = clean(withBasePath("/tools/dashboard"));
const SEARCH_PAGES = [
  clean(withBasePath("/advanced-search")),
  clean(withBasePath("/linguistic-search")),
];
const PASSAGES = withBasePath("/data/passages/");
const Compare_PASSAGES = withBasePath("/tools/text-comparisons/");

const isPassage = (path: string) => path.startsWith(PASSAGES);
const isComparePassage = (path: string) => path.startsWith(Compare_PASSAGES);

// true = the search state is still useful on the next page
function keepsState(from: URL, to: URL): boolean {
  const f = clean(from.pathname);
  const t = clean(to.pathname);
  if (t === DASHBOARD && SEARCH_PAGES.includes(f)) return true; // from searches to dashboard
  if (isPassage(f) && isPassage(t)) return true; // aside persists between detail pages
  if (isPassage(f) && t === DASHBOARD) return true; // from passage to dashboard
  if (isComparePassage(f) && isComparePassage(t)) return true; // aside persists between compare pages
  return false;
}

export function resetSearchState() {
  // order matters: the NoSketch class reacts to noskeQuery = null,
  // so allowedIds must be set to null AFTER it, to have the last word
  noskeQuery.set(null);
  filteredIds.set(new Set()); // or your store's initial value
  resetFilters();
  allowedIds.set(null);
}

export function initSearchLifecycle() {
  document.addEventListener("astro:before-preparation", (event) => {
    if (!keepsState(event.from, event.to)) resetSearchState();
  });
}
