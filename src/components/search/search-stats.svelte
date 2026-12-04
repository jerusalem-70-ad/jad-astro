<script lang="ts">
  import { results } from "@/lib/search/search-state.ts";

  const text = $derived(
    $results.found === 1
      ? "1 passage"
      : $results.found > 1
        ? `${$results.found} passages`
        : "no passage",
  );
</script>

<p class="text-base font-bold text-brand-800 text-center pt-2 font-mono">
  {$results.loading ? "Searching…" : text}
</p>