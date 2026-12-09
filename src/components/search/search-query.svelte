<script lang="ts">
  import { filters, setQuery } from "@/stores/jad_store.ts";

  let {
    label = "Search in texts",
    placeholder = "",
  }: { label?: string; placeholder?: string } = $props();
</script>

<input
  type="search"
  aria-label={label}
  {placeholder}
  value={$filters.query}
  oninput={(e) => setQuery(e.currentTarget.value)}
  class="p-2 border-3 border-brand-400 rounded-md w-full bg-white  focus-visible:outline-accent focus-visible:ring-2 focus-visible:ring-yellow-300"
/>