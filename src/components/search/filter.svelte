<script lang="ts">
import { filters, toggleValue, setMode } from "@/stores/jad_store.ts";
import FilterModes from "@/components/search/filter-modes.svelte";
import type { FilterMode, OperatorKey } from "@/types/store";
import FilterPanel from "@/components/search/filter-panel.svelte";
  let {
    title,
    items,
    counts = {},
    field,
    modes = [],
    help = "",
    searchable = true,
  }: {
    title: string;
    items: { name: string }[];
    counts?: Record<string, number>;
    field: OperatorKey;
    modes?: FilterMode[];
    help?: string;
    searchable?: boolean;
  } = $props();

  const PAGE_SIZE = 5;
  const id = $derived(title.toLowerCase().replace(/\W+/g, "-"));

  let query = $state("");
  let visibleCount = $state(PAGE_SIZE);

  // What is selected (from the store). A Set makes .has() fast.
  const selected = $derived(new Set($filters[field]));

  // What is shown
  const filteredItems = $derived.by(() => {
    const q = query.toLowerCase();
    return items
      .filter((a) => a.name.toLowerCase().includes(q) || selected.has(a.name))
      .sort((a, b) => {
        // 1) selected first, so they never hide behind "Show more"
        const selA = selected.has(a.name) ? 1 : 0;
        const selB = selected.has(b.name) ? 1 : 0;
        if (selA !== selB) return selB - selA;
        // 2) then by count, highest first
        return (counts[b.name] ?? 0) - (counts[a.name] ?? 0);
      });
  });

  const visibleItems = $derived(filteredItems.slice(0, visibleCount));

  // Actions
 function onSearch(e: Event & { currentTarget: HTMLInputElement }) {
    query = e.currentTarget.value;
    visibleCount = PAGE_SIZE; // a new search text starts on the first page
  }
  const showMore = () => (visibleCount += PAGE_SIZE);
  const showLess = () => (visibleCount = Math.max(PAGE_SIZE, visibleCount - PAGE_SIZE));
</script>

<FilterPanel {title} {help}>

    <div class="max-h-72 overflow-y-auto pr-1">
      {#if searchable}
        <input
          type="search"
          aria-label={`Search ${title}`}
          bind:value={query}
          oninput={onSearch}
          placeholder={`Search ${title.toLowerCase()}...`}
          class="mt-2 p-2 border border-neutral-300 rounded-md w-full bg-white"
        />
      {/if}

      <ul class="mt-2 space-y-1">
        {#each visibleItems as item (item.name)}
          <li>
            <label class="flex items-center gap-2">
              <input
                type="checkbox"
                disabled={(counts[item.name] ?? 0) === 0 && !selected.has(item.name.toLowerCase())}
                checked={selected.has(item.name.toLowerCase())}
                value={query}                
                onchange={() => toggleValue(field, item.name.toLowerCase())}
              />
              <span>
                {item.name}
                <span class="text-neutral-700">({counts[item.name] ?? 0})</span>
              </span>
            </label>
          </li>
        {/each}
      </ul>

      <div class="flex justify-between px-2 py-1">
        {#if visibleCount < filteredItems.length}
          <button
            type="button"
            onclick={showMore}
            class="mt-2 text-brand-700 cursor-pointer underline underline-offset-2 hover:text-brand-500"
          >
            Show more
          </button>
        {/if}
        {#if visibleCount > PAGE_SIZE}
          <button
            type="button"
            onclick={showLess}
            class="mt-2 text-brand-700 cursor-pointer underline underline-offset-2 hover:text-brand-500"
          >
            Show less
          </button>
        {/if}
      </div>

     <FilterModes {field} {modes} />
    </div>
</FilterPanel>