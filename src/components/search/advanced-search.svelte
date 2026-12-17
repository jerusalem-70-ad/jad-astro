<script lang="ts">
  import SearchController from "@/components/search/search-controller.svelte";
  import SearchQuery from "@/components/search/search-query.svelte";
  import SearchSort from "@/components/search/search-sort.svelte";
  import SearchPanel from "@/components/search/search-panel.svelte";
  import CurrentFilters from "@/components/search/current-filters.svelte";
  import SearchStats from "@/components/search/search-stats.svelte";
  import SearchHits from "@/components/search/search-hits.svelte";
  import NavLink from "@/components/nav-link.svelte"
import { applyUrlFilters, startUrlSync } from "@/lib/search/url-state.ts";


  import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";

  // On small screens the filters are hidden behind a button
  let showFilters = $state(false);

  // read search params from url if any
applyUrlFilters();
 $effect(() => startUrlSync()); 
</script>

<SearchController />
<div class="bg-white border border-gray-300 rounded-xl p-4 shadow-sm">

  <!-- Toolbar: text query + sort, above everything else -->
    <div class="flex flex-wrap items-stretch gap-3 mb-3">
      <button
        type="button"
        aria-label="Filters"
        aria-expanded={showFilters}
        aria-controls="search-filters"
        onclick={() => (showFilters = !showFilters)}
        class="md:hidden flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-300"
      >
        <SlidersHorizontal aria-hidden="true" />
      </button>

      <div class="min-w-48 flex-1">
        <SearchQuery placeholder="Search in the texts…" />
      </div>

      <SearchSort />
    </div>

  <!-- Main area: filters on the left, results on the right -->
  <div class="grid items-start gap-4 md:grid-cols-[minmax(16rem,1fr)_3fr]">
    <div
      id="search-filters"
      class={`${showFilters ? "block" : "hidden"} md:block md:sticky md:top-4 md:max-h-[calc(100vh-2rem)] md:overflow-y-auto`}
    >
      <SearchPanel />
    </div>

    <section class="min-w-0 space-y-3">
      <CurrentFilters />
      <SearchStats />
      <NavLink class="flex w-fit ml-auto py-2 px-4 font-semibold bg-brand-600 hover:bg-brand-500 text-brand-50 rounded-md" 
         href="/tools/dashboard">
          See results in dashboard
      </NavLink>
      <div class="rounded-lg bg-white p-2 shadow-xs md:p-4">
        <SearchHits variant="detailed" />
      </div>
    </section>
  </div>

</div>