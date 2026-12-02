<script lang="ts">
  import { onMount } from "svelte";
  import instantsearch from "instantsearch.js";
  import TypesenseInstantsearchAdapter from "typesense-instantsearch-adapter";
  import FilterPanel from "@/components/search/filter-panel.svelte";
  import {
    searchBox,
    infiniteHits,
    refinementList,
    stats
  } from "instantsearch.js/es/widgets";

  import authorMap from "@/content/data/authors_map.json";
  import { withBasePath } from "@/lib/withBasePath";
// svelte store to write the selected Jad id for the graph db to read and trigger the similarity search
  import { selectedJadId } from '@/stores/jad_store.ts';

  import Info from '@lucide/svelte/icons/info';
  import X from '@lucide/svelte/icons/x';
  
  export let enableGraph = false; 
  export let comparison = false; 

  const authorLookupMap: Record<string, string> = authorMap

  // set elements for the search,bind them later for reactivity
  let container:HTMLElement;
  let searchbox:HTMLElement;
let refinementsAuthors:HTMLElement;
let refinementsWorks:HTMLElement;
let statsContainer:HTMLElement;

let hits;
let resultsNumber: number;

let dialog: HTMLDialogElement;

  function initSearch() {
    const typesenseInstantsearchAdapter =
      new TypesenseInstantsearchAdapter({
        server: {
          apiKey: "IA6BWzRrMo7yX3eFqgcFelJzhWkIl64W",
          nodes: [
            {
              host: "typesense.acdh-dev.oeaw.ac.at",
              port: 443,
              protocol: "https",
            },
          ],
          // optional: if you’re in browser
    cacheSearchResultsForSeconds: 2,
        },
        additionalSearchParameters: {
          query_by: "full_text, search_text",
          query_by_weights: "2,1",
          sort_by: "sort_id:asc",
          per_page: 10,
        },
      });

    const search = instantsearch({
      searchClient: typesenseInstantsearchAdapter.searchClient,
      indexName: "JAD-temp",
    });



    search.addWidgets([
      searchBox({
        container: searchbox,
        placeholder: "",
      }),

      stats({
        container: statsContainer,
         templates: {
        text(data, { html }) {
          let count = ""

          if (data.hasManyResults) {
            count += `${data.nbHits} passages`;
          } else if (data.hasOneResult) {
            count += `1 passage`;
          } else {
            count += `no passage`;
          }

          return html`<span>${count}</span>`;
        },
      },
      }),

    refinementList({
      container: refinementsAuthors,
      attribute: "author_search", // searching in the normalized field lower case no dashes
      searchable: true,
      showMore: true,
      showMoreLimit: 10,
      searchablePlaceholder: "",
      limit: 5,
      sortBy: ["name:asc"],
      // customized template to get the original names using authorLookupMap
      templates: {
        item: (item) => {
          const displayName = authorLookupMap[item.label] || item.label;
          const isRefined = item.isRefined ? "checked" : "";

          return `
            <label class="ais-RefinementList-label">
              <input
                type="checkbox"
                class="ais-RefinementList-checkbox"
                value="${item.value}"
                ${isRefined}
              />
              <span class="ais-RefinementList-labelText ml-1 text-sm">${displayName}</span>
            </label>
          `;
        },
      },
      cssClasses: {
        label: "flex items-center space-x-2",
        list: "text-sm text-neutral-700 m-1",
        showMore:
          "w-full text-sm text-brand-700 p-1 border border-brand-700 rounded mt-2 bg-orange-100 hover:bg-brand-700 hover:text-white transition",
        disabledShowMore: "hidden",
        searchableInput:
          "w-full bg-white text-sm text-brand-700 p-1 border border-neutral-300 rounded",
        searchableSubmit: "bg-white",
      },
    }),

    refinementList({
      container: refinementsWorks,
      attribute: "work.title",
      searchable: true,
      showMore: true,
      showMoreLimit: 10,
      limit: 5,
      searchablePlaceholder: "",
      cssClasses: {
        label: "flex items-center space-x-2",
        searchableRoot: "w-full",
        list: "text-sm text-neutral-700 mt-1",
        labelText: "text-sm text-neutral-700",
        count: "hidden",
        showMore:
          "w-full text-sm text-brand-700 p-1 border border-brand-700 rounded mt-2 bg-orange-100 hover:bg-brand-700 hover:text-white transition",
        disabledShowMore: "hidden",
        searchableInput:
          "w-full bg-white text-sm text-brand-700 p-1 border border-neutral-300 rounded",
        searchableSubmit: "bg-white",
      },
    }),

      infiniteHits({
        container: container.querySelector("#hits") ?? "#hits",
        templates: {
          item(hit, { html }) {
             const title = hit.position_in_work
            ? `${hit.work[0].title} (${hit.position_in_work})`
            : hit.work?.[0]?.title || "N/A";

          const passageTitle =
            hit.work?.[0]?.author?.length > 0
              ? `${hit.work[0].author[0].name}: ${title}`
              : title || "N/A";

            if (enableGraph) {
              return html`
                  <button
                    class="py-1 text-start underline text-sm text-brand-700 hover:text-brand-500 cursor-pointer"
                    data-id="${hit.id}"
                  >
                    (#${hit.id.substr(16)}) ${passageTitle}
                  </button>
              `;
            }

             if (comparison) {
              return html`
                 <a
                href="${withBasePath(`/tools/text-comparisons/${hit.id}`)}"
                class="py-1 underline text-sm font-medium text-brand-700 hover:text-brand-500 transition"
              >
                (#${hit.id.substr(16)}) ${passageTitle}
              </a>
              `;
            }
            
            return html`
             
              <a
                href="${withBasePath(`/data/passages/${hit.id}`)}"
                class="py-1 underline text-sm font-medium text-brand-700 hover:text-brand-500 transition"
              >
                (#${hit.id.substr(16)}) ${passageTitle}
              </a>
            `;
          },
        },
      }),
    ]);

    search.start();

    //  only active when graph mode is on
    if (enableGraph) {
      container.addEventListener("click", (e: MouseEvent) => {
        const target = e.target;
        if (!(target instanceof Element)) return;

        const btn = target.closest("[data-id]");
        if (!(btn instanceof HTMLElement)) return;

        const jadId = btn.dataset.id;
        if (!jadId) return;

        selectedJadId.set(jadId);
        console.log("Selected Jad ID for graph:", jadId);
      });
    }
  }
  onMount(() => {
    initSearch();
  });

  
</script>

<aside bind:this={container}  class="min-h-full bg-white border-r border-brand-200">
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
                  <p>
                  The Quick Search allows you to search the corpus without leaving the current page.
                    You can search the full text or quickly filter passages by <strong>author</strong> and 
                    <strong>work</strong>; the matching passages are displayed below the search fields.
                  </p>
                  <p>
                  Clicking a passage from the results {enableGraph ? 'displays the text-similarities' 
                  : comparison ? 'displays the textual relations' 
                  : 'opens the detailed view page'} for the selected passage.
                  </p>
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
     
       
      <section aria-label="Search in the text of all passages" class="px-3 py-2 border border-neutral-300 rounded m-2 bg-white">
          <h3 class="text-base text-brand-800 px-2 py-1 font-semibold ">Search in texts</h3>
          <div bind:this={searchbox} id="searchbox" data-hit-base-path="/text-comparisons" ></div>
      </section>
      <section  id="refinements-section" class="space-y-3">
      <FilterPanel title="Authors">
        <div bind:this={refinementsAuthors}></div>
      </FilterPanel>
        <FilterPanel title="Works">
        <div bind:this={refinementsWorks}></div>
      </FilterPanel>
          
      </section>
      <section>
        <h3 class="text-lg font-bold text-brand-800 text-center pt-2 font-mono text-shadow-brand-200 text-shadow-sm" bind:this={statsContainer}></h3>
        <div bind:this={hits} id="hits" class="px-4 overflow-y-auto"></div>
      </section>
      </div>
    </aside>