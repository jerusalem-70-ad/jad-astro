<script lang="ts">
  import FilterPanel from "@/components/search/filter-panel.svelte";
  import { filters, setValues } from "@/stores/jad_store.ts";
  import type { ListKey } from "@/types/store";

  export let title: string;
  export let field: ListKey;
  export let help: string = "";

  $: currentValue = $filters[field][0] ?? "";

  function onInput(value: string) {
    // Empty input = remove the filter
    if (value.trim() === "") {
      setValues(field, []);
      return;
    }

    // Keep only a whole, non-negative number
    const id = Number(value);
    if (!Number.isInteger(id) || id < 0) return;

    setValues(field, [String(id)]);
  }
</script>

<FilterPanel {title} {help}>
  <div class="mt-2">
    <input
      type="number"
      min="0"
      step="1"
      aria-label={title}
      value={currentValue}
      on:input={(e) => onInput(e.currentTarget.value)}
      placeholder={`Enter ${title.toLowerCase()}...`}
      class="p-2 border border-neutral-300 rounded-md w-full bg-white"
    />
  </div>
</FilterPanel>