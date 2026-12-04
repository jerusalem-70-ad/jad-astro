<script lang="ts">
  import { selectedJadId } from "@/stores/jad_store.ts";
  import { withBasePath } from "@/lib/withBasePath";
  import type { ResultHit } from "@/lib/search/typsense-search.ts";

  interface Props {
    hit: ResultHit;
    mode?: "graph" | "comparison" | "detail";
  }

  let { hit, mode = "detail" }: Props = $props();

  const work = $derived(hit.work?.[0]);
  const title = $derived(
    hit.position_in_work
      ? `${work?.title ?? "N/A"} (${hit.position_in_work})`
      : (work?.title ?? "N/A"),
  );
  const author = $derived(work?.author?.[0]?.name);
  const label = $derived(
    `(#${hit.id.slice(16)}) ${author ? `${author}: ${title}` : title}`,
  );
  const href = $derived(
    withBasePath(
      mode === "comparison"
        ? `/tools/text-comparisons/${hit.id}`
        : `/data/passages/${hit.id}`,
    ),
  );
</script>

{#if mode === "graph"}
  <!-- sets the selected passage for the graph -->
  <button
    type="button"
    onclick={() => selectedJadId.set(hit.id)}
    class="py-1 text-start underline text-sm text-brand-700 hover:text-brand-500 cursor-pointer"
  >
    {label}
  </button>
{:else}
  <a
    {href}
    class="py-1 underline text-sm font-medium text-brand-700 hover:text-brand-500 transition"
  >
    {label}
  </a>
{/if}