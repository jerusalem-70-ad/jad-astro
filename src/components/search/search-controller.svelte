<script lang="ts">
  import { startSearch } from "@/lib/search/search-state.ts";

  let { collectIds = false }: { collectIds?: boolean } = $props();

  // startSearch returns a "stop" function. An effect runs it as cleanup
  // when the component is removed (or when collectIds changes).
  $effect(() => startSearch({ collectIds }));
</script>