<script lang="ts">
import { filters, toggleValue, setMode } from "@/stores/jad_store.ts";
import type { FilterMode, OperatorKey } from "@/types/store";
import FilterPanel from "@/components/search/filter-panel.svelte";


export let title: string;
export let items: { name: string }[];
export let counts: Record<string, number> = {};
export let field: OperatorKey; // which filter field to update
export let modes: FilterMode[] = ["OR", "AND", "NOT"]; // which buttons to show; [] = none
export let help: string = "";
export let searchable: boolean = true;

const PAGE_SIZE = 5;
const id = title.toLowerCase().replace(/\W+/g, "-");

let query = "";
let visibleCount = PAGE_SIZE;

// A new search text starts again with the first page
$: {
  query;
  visibleCount = PAGE_SIZE;
}

// ---------- What is selected (read from the store) ----------
// A Set makes "is this selected?" fast, and .has() reads nicely
$: selected = new Set($filters[field]);

// One value that describes the buttons: "OR" | "AND" | "NOT"
$: mode = $filters.excludes[field] ? "NOT" : $filters.operators[field];

// ---------- What is shown ----------
$: filteredItems = items
  .filter(
    (a) =>
      a.name.toLowerCase().includes(query.toLowerCase()) ||
      selected.has(a.name.toLowerCase())
  )
  .sort((a, b) => {
    // 1) selected items first, so they never fall behind "Show more"
    const selA = selected.has(a.name.toLowerCase()) ? 1 : 0;
    const selB = selected.has(b.name.toLowerCase()) ? 1 : 0;
    if (selA !== selB) return selB - selA;

    // 2) then by count, highest first
    return (counts[b.name] ?? 0) - (counts[a.name] ?? 0);
  });

$: visibleItems = filteredItems.slice(0, visibleCount);

// ---------- Actions ----------
function showMore() {
  visibleCount += PAGE_SIZE;
}

function showLess() {
  visibleCount = Math.max(PAGE_SIZE, visibleCount - PAGE_SIZE);
}
</script>

<FilterPanel {title} {help}>

    <div class="max-h-72 overflow-y-auto pr-1">
      {#if searchable}
        <input
          type="search"
          aria-label={`Search ${title}`}
          bind:value={query}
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
                on:change={() => toggleValue(field, item.name.toLowerCase())}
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
            on:click={showMore}
            class="mt-2 text-brand-700 cursor-pointer underline underline-offset-2 hover:text-brand-500"
          >
            Show more
          </button>
        {/if}
        {#if visibleCount > PAGE_SIZE}
          <button
            type="button"
            on:click={showLess}
            class="mt-2 text-brand-700 cursor-pointer underline underline-offset-2 hover:text-brand-500"
          >
            Show less
          </button>
        {/if}
      </div>

      {#if modes.length > 0}
        <div class="flex gap-1 justify-end place-items-center">
          <span>{modes.length > 1 ? "Searching mode:" : "Filter:"}</span>
          {#each modes as m (m)}
            <button
              type="button"
              aria-pressed={mode === m}
              class={`px-2 py-1 rounded text-xs border cursor-pointer ${
                mode === m
                  ? "bg-brand-600 text-white border-brand-600"
                  : "bg-white border-neutral-300"
              }`}
              on:click={() => setMode(field, m)}
            >
              {m}
            </button>
          {/each}
        </div>
      {/if}
    </div>
</FilterPanel>