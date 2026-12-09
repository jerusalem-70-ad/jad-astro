<script lang="ts">
// component for the button AND/OR/NOT in the common filter and hierarchical filter
  import { filters, setMode } from "@/stores/jad_store.ts";
  import type { FilterMode, OperatorKey } from "@/types/store";

  // modes = the buttons to show: ["OR","AND","NOT"], ["NOT"] or [] (nothing)
  let { field, modes }: { field: OperatorKey; modes: FilterMode[] } = $props();

  // One value that describes the buttons: "OR" | "AND" | "NOT"
  const mode = $derived($filters.excludes[field] ? "NOT" : $filters.operators[field]);
</script>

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
        onclick={() => setMode(field, m)}
      >
        {m}
      </button>
    {/each}
  </div>
{/if}