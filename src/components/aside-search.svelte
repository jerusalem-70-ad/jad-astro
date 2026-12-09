<script lang="ts">
  import SearchController from "@/components/search/search-controller.svelte";
  import SearchQuery from "@/components/search/search-query.svelte";
  import SearchPanel from "@/components/search/search-panel.svelte";
  import SearchStats from "@/components/search/search-stats.svelte";
  import SearchHits from "@/components/search/search-hits.svelte";

  import Info from "@lucide/svelte/icons/info";
  import X from "@lucide/svelte/icons/x";

  type Mode = "graph" | "comparison" | "detail";

  // What a click on a result does
  let { mode = "detail" }: { mode?: Mode } = $props();

  const clickEffect: Record<Mode, string> = {
    graph: "displays the text-similarities",
    comparison: "displays the textual relations",
    detail: "opens the detailed view page",
  };
</script>

<SearchController />

<aside class="flex h-full min-h-0 flex-col bg-white border-r border-brand-200">
  <!-- Fixed top part: help, text search, filters -->
  <div class="shrink-0 space-y-2 p-2">
    <button
      id="aside-info"
      type="button"
      popovertarget="aside-info-popover"
      class="flex w-full cursor-help gap-2 justify-center items-center py-2 text-lg font-bold border border-neutral-200 shadow-xs rounded-md p-2 bg-brand-400 text-white [anchor-name:--aside-info]"
    >
      <h2>How to</h2>
      <Info></Info>
    </button>

    <div
      popover
      id="aside-info-popover"
      class="m-0 mt-1 inset-auto w-xl max-w-[90vw] max-h-[80vh] overflow-y-auto rounded-md border border-brand-600 bg-white p-0 shadow-lg
             [position-anchor:--aside-info] [position-area:bottom_span-right] [position-try-fallbacks:flip-block,flip-inline]"
    >
      <h1 class="font-semibold text-lg bg-brand-600/90 text-white p-5 prose">How to use the quick search?</h1>

      <div class="prose p-5">
        <p>
          The Quick Search allows you to search the corpus without leaving the current page.
          You can search the full text or quickly filter passages by <strong>author</strong> and
          <strong>work</strong>; the matching passages are displayed below the search fields.
        </p>
        <p>
          Clicking a passage from the results {clickEffect[mode]} for the selected passage.
        </p>
        <button
          type="button"
          popovertarget="aside-info-popover"
          popovertargetaction="hide"
          aria-label="Close"
          class="inline-flex items-center font-semibold mt-4 cursor-pointer rounded-md bg-brand-600/90 px-4 py-2 text-lg text-white hover:bg-brand-500"
        >
          Close <X></X>
        </button>
      </div>
    </div>

    <section
      aria-label="Search in the text of all passages"
      class="px-3 py-2 border border-neutral-300 rounded bg-white"
    >
      <h3 class="text-base text-brand-800 px-2 py-1 font-semibold">Search in texts</h3>
      <SearchQuery />
    </section>

    <SearchPanel filterKeys={["authors", "works"]} showHowTo={false} />
  </div>

  <!-- Results: only this part scrolls -->
  <section class="min-h-0 flex-1 overflow-y-auto">
    <SearchStats />
    <SearchHits variant="compact" {mode} />
  </section>
</aside>