<script lang="ts">
  import { withBasePath } from "@/lib/withBasePath";
  import type { ResultHit } from "@/lib/search/typsense-search.ts";

  let { hit }: { hit: ResultHit } = $props();

  let expanded = $state(false);

  const dates = (work: NonNullable<ResultHit["work"]>[number]) =>
    (work.date ?? []).map((d) => d.value).filter(Boolean).join(", ");
</script>

<article class="grid w-full gap-2 p-5 border border-neutral-200 border-l-2 border-l-brand-600  hover:bg-brand-50 rounded-md shadow-xs">
  <h3 class="font-semibold text-base md:text-lg text-brand-800">
    <a href={withBasePath(`/data/passages/${hit.id}`)} class="underline">
      (#{hit.id.slice(16)}) {hit.title}
    </a>
  </h3>

  <p class="italic" class:line-clamp-2={!expanded}>
    {#if hit.snippet}
      {@html hit.snippet}
      {#if hit.normalizedMatch}
        <span class="text-xs text-brand-400">(normalized match)</span>
      {/if}
    {:else}
      {hit.full_text}
    {/if}
  </p>

  {#if hit.normalizedMatch}
    <details class="m-1 px-3 py-2 text-sm">
      <summary class="cursor-pointer text-brand-400">
        <span class="font-semibold">NB!</span> This is the normalized match. Click here to see the original text
      </summary>
      <p class="mt-1 italic">{hit.full_text}</p>
    </details>
  {/if}
<div class="flex items-start justify-between">  
      <div class="work-details text-sm">
        {#each hit.work ?? [] as work}
          <div class="work-item">
            <p><strong>Title:</strong> {work.title ?? "Unknown Title"}</p>
            <p>
              <strong>Author:</strong>
              {(work.author ?? []).map((a) => a.name ?? "Unknown Author").join(", ")}
            </p>
            <p><strong>Date:</strong> {dates(work)}</p>
          </div>
        {:else}
          <p>No works available</p>
        {/each}
      </div>
      <button
      type="button"
      aria-expanded={expanded}
      onclick={() => (expanded = !expanded)}
      class="text-brand-600 hover:bg-brand-400 hover:text-white hover:border-brand-400 text-sm font-medium m-1
             py-1 px-2 border border-brand-900 rounded-sm focus-visible:bg-brand-400 focus-visible:text-white focus-visible:border-white"
    >
      {expanded ? "Show less" : "Show more"}
    </button>
  
</div>
</article>