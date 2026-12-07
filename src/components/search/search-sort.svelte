<script lang="ts">
  import { filters, setSort } from "@/stores/jad_store.ts";
  import { SORT_OPTIONS } from "@/lib/search/sort-config.ts";
  import type { SortKey } from "@/lib/search/sort-config.ts";
</script>

<label class="flex items-center gap-2 text-sm">
  <span>Sort by</span>
  <select
    value={$filters.sort}
    onchange={(e) => setSort(e.currentTarget.value as SortKey)}
    class="p-2 rounded-lg border border-brand-200 border-l-4 border-l-brand-400 bg-white"
  >
    {#each SORT_OPTIONS as option (option.key)}
      <option value={option.key}>{option.label}</option>
    {/each}
  </select>
</label>