<script lang="ts">
  import { filters } from "@/stores/jad_store.ts";
  import { results, hasMore, loadMore } from "@/lib/search/search-state.ts";
  import HitCompact from "@/components/search/search-hit-compact.svelte";
  import HitDetailed from "@/components/search/search-hit-detailed.svelte";

  interface Props {
    // compact: one line per hit (aside).  detailed: snippet + work details (advanced search)
    variant?: "compact" | "detailed";
    // What a click does in the compact variant (the detailed one always opens the passage)
    mode?: "graph" | "comparison" | "detail";
  }

  let { variant = "compact", mode = "detail" }: Props = $props();
</script>

{#if $results.loading && $results.hits.length === 0}
  <p class="px-4 py-2 text-sm">Searching…</p>
{:else if $results.hits.length === 0}
  <p class="px-4 py-2 text-sm">
    No results{$filters.query ? ` for “${$filters.query}”` : ""}.
  </p>
{:else}
  <!-- while a new search is running, the old hits stay visible but dimmed -->
  <ul class="px-4 space-y-2 transition-opacity" class:opacity-50={$results.loading}>
    {#each $results.hits as hit (hit.id)}
      <li>
        {#if variant === "compact"}
          <HitCompact {hit} {mode} />
        {:else}
          <HitDetailed {hit} />
        {/if}
      </li>
    {/each}
  </ul>

  {#if $hasMore}
    <div class="px-4 py-3">
      <button
        type="button"
        onclick={loadMore}
        disabled={$results.loadingMore}
        class="w-full text-sm text-brand-700 p-1 border border-brand-700 rounded bg-orange-100 hover:bg-brand-700 hover:text-white transition disabled:opacity-50"
      >
        {$results.loadingMore ? "Loading…" : "Show more results"}
      </button>
    </div>
  {/if}
{/if}