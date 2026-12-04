<script lang="ts">
  import FilterPanel from "@/components/search/filter-panel.svelte";
  import { filters, setValues } from "@/stores/jad_store.ts";
  import type { ListKey } from "@/types/store";

  export let title: string;
  export let field: ListKey;
  export let help: string = "";

  const min = 0;
  const max = 30;

  // Local value: follows the slider while the user drags,
  // and is reset from the store when the store changes (e.g. "Reset")
  let value = min;
  $: value = Number($filters[field][0] ?? min);

  // Called when the user lets go of the slider
  function commit() {
    // min means "no filter", so remove it from the store
    setValues(field, value === min ? [] : [String(value)]);
  }
</script>

<FilterPanel {title} {help}>
  <div class="mt-3 px-1">
    <div class="flex justify-between items-center mb-2">
      <span>Minimum connectedness</span>
      <span class="font-semibold text-brand-700">{value}</span>
    </div>

    <input
      type="range"
      {min}
      {max}
      step="1"
      bind:value
      on:change={commit}
      aria-label={title}
      class="w-full cursor-pointer accent-brand-600"
    />

    <div class="flex justify-between text-neutral-500 mt-1">
      <span>{min}</span>
      <span>{max}</span>
    </div>
  </div>
</FilterPanel>