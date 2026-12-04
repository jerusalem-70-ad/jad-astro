<script lang="ts">
import FilterList from "@/components/search/filter.svelte";
import FilterListId from "@/components/search/filter-id.svelte";
import FilterConnectedness from "@/components/search/filter-connectedness.svelte";
import FilterDateRange from "@/components/search/filter-date-range.svelte";
import { filters } from "@/stores/jad_store.js";
import { LIST_FILTERS } from "@/lib/search/filter-config.ts";
import { runSearch, fetchOwnFacets, getFacet } from "@/lib/search/typsense-search.ts";

import Info from "@lucide/svelte/icons/info";
import X from "@lucide/svelte/icons/x";

import type { Filters, OperatorKey } from "@/types/store";
  import Filter from "@/components/search/filter.svelte";

// props to control if to include search field and sort 
export let showQuery = false;
export let showSort = false

// prop to use only selected filters - default use all
export let filterKeys: OperatorKey[] | undefined = undefined // undefined for all filters

$: visibleFilters = filterKeys
  ? LIST_FILTERS.filter(f => filterKeys.includes(f.key))
  : LIST_FILTERS


type CountMap = Record<string, number>;
type FacetItem = { name: string };

// All options per filter, filled once and then kept (so options never disappear while filtering)
let masterLists: Partial<Record<OperatorKey, FacetItem[]>> = {};

// How many results each option has right now (changes with every search)
let counts: Partial<Record<OperatorKey, CountMap>> = {};

// Used to ignore answers of old requests when the user clicks quickly
let searchToken = 0;


async function updateSearch(currentFilters: Filters) {
  const token = ++searchToken;

  // The two requests don't depend on each other, so run them at the same time
  const [res, own] = await Promise.all([
    runSearch(currentFilters),      // main search (also updates the graph ids)
    fetchOwnFacets(currentFilters), // counts for OR / NOT fields that have a selection
  ]);

  if (token !== searchToken || !res) return;

  const nextCounts: Partial<Record<OperatorKey, CountMap>> = {};
  const nextMaster = { ...masterLists };

  for (const { key, facet } of LIST_FILTERS) {
    // Own facets if this field has them, otherwise the main response
    const list = own[key] ?? getFacet(res, facet);

    nextCounts[key] = Object.fromEntries(list.map((c) => [c.value, c.count]));

    // Master list: only filled the first time, sorted by count
    if (!nextMaster[key]?.length) {
      nextMaster[key] = [...list]
        .sort((a, b) => b.count - a.count)
        .map((c) => ({ name: c.value }));
    }
  }

  // Assign new objects: this is what tells Svelte to update the screen
  counts = nextCounts;
  masterLists = nextMaster;
}

// Whenever filters change (store), start a new Typesense query
$: updateSearch($filters);
</script>

<div class="space-y-2">
  <!-- Info button + popover -->
  <button
    id="filter-info"
    type="button"
    popovertarget="filter-info-popover"
    class="flex w-full cursor-help gap-2 justify-center items-center py-2 text-lg font-bold border border-neutral-200 shadow-xs rounded-md p-2 bg-brand-400 text-white [anchor-name:--filter-info]"
  >
    <h2>How to</h2>
    <Info></Info>
  </button>

<div
  popover
  id="filter-info-popover"
  class="m-0 mt-1 inset-auto w-xl max-w-[90vw] max-h-[80vh] overflow-y-auto rounded-md border border-brand-600 bg-white p-0 shadow-lg
         [position-anchor:--filter-info] [position-area:bottom_span-right] [position-try-fallbacks:flip-block,flip-inline]"
>
  <h1 class="font-semibold text-lg bg-brand-600/90 text-white p-5 prose">How to use the filters?</h1>

  <div class="prose p-5">
    <p>Use the filters in the <strong>aside panel</strong> to refine the corpus and display only the passages matching your criteria.</p>

    <ul class="list-disc">
      <li><strong>Combine filters</strong> to narrow your results.</li>
      <li>
        Most filter panels let you select the <strong>search mode</strong> using the buttons:
        <ul>
          <li><strong>OR</strong> - displays results matching <strong>at least one</strong> of the selected filter values.</li>
          <li><strong>AND</strong> - displays results matching <strong>all</strong> selected filter values.</li>
          <li><strong>NOT</strong> - displays results <strong>excluding</strong> all selected filter values.</li>
        </ul>
      </li>
    </ul>

    <p>
      Example: Under <strong>KEYWORDS</strong>, selecting <i>Anti-Judaism</i> and <i>Typology</i> with <strong>AND</strong> displays passages containing both keywords.
      Using <strong>OR</strong> displays passages containing either <i>Anti-Judaism</i> or <i>Typology</i> or both.
      Using <strong>NOT</strong> displays passages containing neither of the keywords.
    </p>

    <p>The visualisations update instantly as filters are applied.</p>

    <button
      type="button"
      popovertarget="filter-info-popover"
      popovertargetaction="hide"
      aria-label="Close"
      class="inline-flex items-center font-semibold mt-4 cursor-pointer rounded-md bg-brand-600/90 px-4 py-2 text-lg text-white hover:bg-brand-500"
    >
      Close <X></X>
    </button>
  </div>
</div>
 

  <div class="space-y-4">
    <FilterListId title="Passage ID" field="rec_id" />

    {#each visibleFilters as f (f.key)}
      <FilterList
        title={f.title}
        field={f.key}
        items={masterLists[f.key] ?? []}
        counts={counts[f.key] ?? {}}
        modes={f.modes}
        searchable={f.searchable}
        help={f.help}
      />
    {/each}
    <FilterDateRange
      title ="Year range"
      help="Filter for passages whose dating overlaps this range."
      />
    <FilterConnectedness
      title="Connectedness"
      field="connectedness"
      help="Number of related passages (i.e. sources or derivates)."
    />
  </div>
</div>