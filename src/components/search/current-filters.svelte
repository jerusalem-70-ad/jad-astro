<script lang="ts">
  import { filters, defaultFilters } from "@/stores/jad_store.js";
  import { setDateRange } from "@/stores/jad_store.js";
  import type { Filters, OperatorKey } from "@/types/store";
  import { LIST_FILTERS } from "@/lib/search/filter-config.ts";
  import { displayPath } from "@/lib/search/hierarchy.ts";
  import { noskeQuery, clearNoskeQuery } from "@/lib/search/search-state.ts";
  import { setQuery } from "@/stores/jad_store.ts";

  let { showNoske = false } = $props();

  const SEARCH_TYPE_LABELS: Record<string, string> = {
    simple: "Word",
    lemma: "Lemma",
    phrase: "Phrase",
    cql: "CQL",
  };

const HIERARCHICAL = new Set<ListKey>(
  LIST_FILTERS.filter((f) => f.childFacet).map((f) => f.key),
);

// "Lk > 019|19" -> "Lk > 19";  other filters: first letter in upper case
function displayValue(field: ListKey, value: string) {
  if (HIERARCHICAL.has(field)) return displayPath(value);
  return value.charAt(0).toUpperCase() + value.slice(1);
}
  type ListKey = {
    [K in keyof Filters]: Filters[K] extends string[] ? K : never;
  }[keyof Filters];

  type Mode = "OR" | "AND" | "NOT";

  // Record<ListKey, string> forces a label for EVERY list filter.
  const LABELS: Record<ListKey, string> = {
    authors: "Authors",
    works: "Works",
    genres: "Genres",
    keywords: "Keywords",
    place: "Place",
    century: "Century",
    lit_ref: "Liturgical references",
    bibl_ref: "Biblical references",
    comm_bible: "Commented Bible", 
    manuscripts: "Manuscripts",
    rec_id: "Passage ID", 
    clusters: "Cluster",
    connectedness: "Connectedness",
    status: "Status",

  };

  // Fixed display order
  const FILTER_KEYS = Object.keys(LABELS) as ListKey[];

  let activeFilters = $derived(
    FILTER_KEYS.filter((key) => $filters[key].length > 0).map(
      (key) => [key, $filters[key]] as const
    )
  );
 
// Type guard: true if this field has an operator/exclude flag (rec_id has none)
  function hasMode(field: ListKey): field is ListKey & OperatorKey {
    return field in $filters.operators;
  }

  function modeFor(field: ListKey): Mode {
    if (!hasMode(field)) return "OR";
    if ($filters.excludes[field]) return "NOT";
    return $filters.operators[field] ?? "OR";
  }

  // Word shown between values. "NOT a OR b" reads as NOT (a OR b),
  // which is exactly what Typesense's `field:!=[a,b]` means.
  function separatorFor(field: ListKey): "OR" | "AND" {
    const mode = modeFor(field);
    return mode === "NOT" ? "OR" : mode;
  }

  function resetFilters() {
    filters.set(structuredClone(defaultFilters));
  }

  function removeValue(field: ListKey, value: string) {
    filters.update((f) => ({
      ...f,
      [field]: f[field].filter((v) => v !== value)
    }));
  }


  const hasDate = $derived(
    $filters.dateRange.from !== null || $filters.dateRange.to !== null,
  );
  const activeCount = $derived(activeFilters.length + (hasDate ? 1 : 0));
// extr chips for noske
   // prepare chips booleans checks
  const queryChip = $derived(showNoske ? $noskeQuery : null);


  // the Typesense text query (advanced search)
  const textQuery = $derived($filters.query.trim());

  const hasAnything = $derived(
    activeCount > 0 || queryChip !== null || textQuery !== "",
  );
  const badgeCount = $derived(
    activeCount + (queryChip ? 1 : 0) + (textQuery ? 1 : 0),
  );

  
</script>

<div
  class="flex min-h-12 items-center gap-3 rounded-lg border border-brand-200 border-l-4 border-l-brand-400
         bg-white px-3 py-2 text-sm shadow-sm"
>
{#if !hasAnything}
  <p class="text-neutral-600">No filters active, showing all passages.</p>
{:else}
  <span
    class="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-bold text-white"
    title="Active filter groups"
  >
    {badgeCount}
  </span>

  
    {#if queryChip}
       <div class="flex flex-wrap items-center gap-1.5">
         <strong class="text-xs font-semibold tracking-wide text-brand-700 uppercase">{SEARCH_TYPE_LABELS[queryChip.type] ?? "Query"}</strong>
         <span class="inline-flex items-center gap-1 rounded-full border py-0.5 pr-1 pl-2.5 font-medium border-brand-300/60 bg-brand-100 text-brand-800">{queryChip.query}</span>
        
        </div>
     {/if}
     {#if textQuery}
       <div class="flex flex-wrap items-center gap-1.5">
         <strong class="text-xs font-semibold tracking-wide text-brand-700 uppercase">
           Text query
         </strong>
         <span class="inline-flex items-center gap-1 rounded-full border py-0.5
         pr-1 pl-2.5 font-medium border-brand-300/60 bg-brand-100 text-brand-800">{textQuery}</span>
        
        </div>
     {/if}
  
    <ul class="flex flex-1 flex-wrap items-center gap-x-5 gap-y-2">
      {#each activeFilters as [field, values] (field)}
          <li class="flex flex-wrap items-center gap-1.5">
            <strong class="text-xs font-semibold tracking-wide text-brand-700 uppercase">
              {LABELS[field]}
            </strong>
             {#if modeFor(field) === "NOT"}
              <span class="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                NOT
              </span>
            {/if}
            {#each values as value, i (value)}
              {#if i > 0}
                <span class="text-[10px] font-bold text-brand-350">{separatorFor(field)}</span>
              {/if}
              <span
                class={`inline-flex items-center gap-1 rounded-full border py-0.5 pr-1 pl-2.5 font-medium ${
                  modeFor(field) === "NOT"
                    ? "border-red-300 bg-red-50 text-red-800 line-through"
                    : "border-brand-300/60 bg-brand-100 text-brand-800"
                }`}
              >
                        {displayValue(field, value)}
                        <button
                          type="button"
                          onclick={() => removeValue(field, value)}
                          aria-label="Remove {displayValue(field, value)} from {LABELS[field]}"
                          class="flex h-4 w-4 cursor-pointer items-center justify-center rounded-full text-brand-600
                                hover:bg-brand-500 hover:text-white"
                        >
                          ×
                        </button>
                      </span>
                    {/each}
                  </li>
          {/each}
          {#if hasDate}
            <li class="flex flex-wrap items-center gap-1.5">
              <strong class="text-xs font-semibold tracking-wide text-brand-700 uppercase">
                Year range
              </strong>
              <span
                class="inline-flex items-center gap-1 rounded-full border border-brand-300/60 bg-brand-100 py-0.5 pr-1 pl-2.5 font-medium text-brand-800"
              >
                {$filters.dateRange.from ?? "…"} – {$filters.dateRange.to ?? "…"}
                <button
                  type="button"
                  onclick={() => setDateRange({ from: null, to: null })}
                  aria-label="Remove year range"
                  class="flex h-4 w-4 cursor-pointer items-center justify-center rounded-full text-brand-600 hover:bg-brand-500 hover:text-white"
                >
                  ×
                </button>
              </span>
            </li>
          {/if}
      </ul>
      {#if activeCount != 0}
      <button
        type="button"
        onclick={resetFilters}
        class="shrink-0 cursor-pointer rounded-md border border-brand-500 px-3 py-1.5 font-semibold text-brand-500
               transition hover:bg-brand-500 hover:text-white"
      >
        Reset filters
      </button>
      {/if}
       {#if textQuery}
         <button type="button" onclick={() => setQuery("")} class="shrink-0 cursor-pointer rounded-md border border-brand-500 px-3 py-1.5 font-semibold text-brand-500
                 transition hover:bg-brand-500 hover:text-white">
           Reset text query
         </button>
     {/if}
      {#if queryChip}
      
         <button type="button" onclick={clearNoskeQuery} class="shrink-0 cursor-pointer rounded-md border border-brand-500 px-3 py-1.5 font-semibold text-brand-500
                 transition hover:bg-brand-500 hover:text-white">
           Reset text query
         </button>
     {/if}

  {/if}
</div>