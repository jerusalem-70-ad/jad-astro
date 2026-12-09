<script lang="ts">
import FilterList from "@/components/search/filter.svelte";
import FilterListId from "@/components/search/filter-id.svelte";
import FilterDateRange from "@/components/search/filter-date-range.svelte";
import FilterConnectedness from "@/components/search/filter-connectedness.svelte";
import { LIST_FILTERS } from "@/lib/search/filter-config.ts";
import { masterLists, facetCounts } from "@/lib/search/search-state.ts";
 import type { FilterKey } from "@/types/store";
import FilterTree from "@/components/search/filter-tree.svelte";
 
 import Info from "@lucide/svelte/icons/info";
 import X from "@lucide/svelte/icons/x";
 
 
 // Which filters to show. undefined = all of them.
 // Example: filterKeys={["authors", "works"]}
 export let filterKeys: FilterKey[] | undefined = undefined;

// The "How to" button and its popover
export let showHowTo: boolean = true;

$: show = (key: FilterKey) => !filterKeys || filterKeys.includes(key);
$: visibleFilters = LIST_FILTERS.filter((f) => show(f.key));
</script>

<div class="space-y-2">
  {#if showHowTo}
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

        <p>The results update instantly as filters are applied.</p>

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
  {/if}

  <div class="space-y-4">
    {#if show("rec_id")}
      <FilterListId title="Passage ID" field="rec_id" />
    {/if}

   {#each visibleFilters as f (f.key)}
  {#if f.childFacet}
    <FilterTree
      title={f.title}
      field={f.key}
      items={$masterLists[f.key] ?? []}
      counts={$facetCounts[f.key] ?? {}}
      modes={f.modes}
      searchable={f.searchable}
      help={f.help}
    />
  {:else}
    <FilterList
      title={f.title}
      field={f.key}
      items={$masterLists[f.key] ?? []}
      counts={$facetCounts[f.key] ?? {}}
      modes={f.modes}
      searchable={f.searchable}
      help={f.help}
    />
  {/if}
{/each}
{#if show("dateRange")}
 <FilterDateRange
    title="Year range"
    help="Shows works whose dating overlaps this range."
  />
{/if}
    {#if show("connectedness")}
      <FilterConnectedness
        title="Connectedness"
        field="connectedness"
        help="Number of related passages (i.e. sources or derivates)."
      />
    {/if}
  </div>
</div>