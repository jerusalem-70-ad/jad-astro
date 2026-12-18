<script lang="ts">
  import { tick } from "svelte";
  import { withBasePath } from "@/lib/withBasePath.js";
  import PassageCard from "@/components/passage-card.svelte";
  
   import type { SlimPassage } from "@/types";

    let { sources, main, derivatives }: {
    sources: SlimPassage[];
    main: SlimPassage;
    derivatives: SlimPassage[];
    } = $props();

  let selectedPassages = $state<SlimPassage[]>([]);
  let inputId = $state("");
  let loading = $state(false);
  let error = $state<string | null>(null);
  let statusMessage = $state("");

  type CardType = "source" | "main" | "derivative" | "selected" | undefined;

// ids of cards that came from the page props but were removed by the user
let removedIds = $state<number[]>([]);

// All cards in one list: page cards first, then user-added ones
const allCards = $derived<{ passage: SlimPassage; type: CardType }[]>([
  ...sources.map((p) => ({ passage: p, type: "source" as const })),
  { passage: main, type: "main" as const },
  ...derivatives.map((p) => ({ passage: p, type: "derivative" as const })),
  ...selectedPassages.map((p) => ({ passage: p, type: "selected" as const })),
]);

// Only the cards that are not removed
const visibleCards = $derived(
  allCards.filter((c) => !removedIds.includes(c.passage.id))
);

  async function findPassageById(id: string) {
    try {
      const response = await fetch(
        withBasePath(`/data/passages/jad_occurrence__${id}.json`)
      );
      if (!response.ok) throw new Error("Passage not found");
      return (await response.json()) as SlimPassage;
    } catch (e) {
      console.error("Error fetching passage:", e);
      return null;
    }
  }

  async function loadPassage(event: SubmitEvent) {
    event.preventDefault();
    loading = true;
    error = null;

    const id = inputId.trim();
    if (!id) {
      error = "Please enter a passage ID.";
      loading = false;
      return;
    }

    const found = await findPassageById(id);
    if (!found) {
      error = "Passage not found.";
      statusMessage = `Passage ${id} not found.`;
      loading = false;
      return;
    }

    // already visible? then it's a real duplicate
    if (visibleCards.some((c) => c.passage.id === found.id)) {
      error = `Passage ${found.id} is already shown.`;
      statusMessage = error;
      loading = false;
      return;
    }

    if (removedIds.includes(found.id)) {
      // it's a page card the user removed earlier: just bring it back
      removedIds = removedIds.filter((id) => id !== found.id);
    } else {
      selectedPassages = [...selectedPassages, found];
    }

    statusMessage = `Passage ${found.id} added.`;
    inputId = "";
    loading = false;

    await tick();
    document
      .getElementById(`card-${found.id}`)
      ?.querySelector<HTMLAnchorElement>("h2 a")
      ?.focus();
  }

   function removePassage(id: number) {
    if (selectedPassages.some((p) => p.id === id)) {
      // user-added card: delete it from the array
      selectedPassages = selectedPassages.filter((p) => p.id !== id);
    } else {
      // card from the page: hide it
      removedIds = [...removedIds, id];
    }
    statusMessage = `Passage ${id} removed.`;
  }
</script>

<div class="grid grid-cols-[auto_1fr] gap-2 items-center">
  <form onsubmit={loadPassage} class="my-4 flex gap-2">
    <label for="passageId" class="sr-only">Passage ID:</label>
    <input
      id="passageId"
      bind:value={inputId}
      placeholder="Enter passage ID"
      class="border border-neutral-300 rounded-md p-2"
    />
    <button
      type="submit"
      class="bg-brand-650 text-brand-50 hover:bg-brand-400 px-3 py-1 rounded-sm"
    >
      Show additional passage
    </button>
  </form>
  <p class="text-sm text-neutral-700">
    If you want to add another passage to compare with, search for it using the
    left sidebar and enter the passage's number in the input box here.
  </p>
</div>

{#if error}
  <p class="text-brand-600 font-bold">{error}</p>
{/if}
<p class="sr-only" aria-live="polite">{statusMessage}</p>

<!-- ONE grid, all cards are direct children of it -->
<div class="w-full mx-auto grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-3 items-start">
  {#each visibleCards as { passage, type } (passage.id)}
    <div id="card-{passage.id}" class="grid">
      <PassageCard {passage} {type} />
      <button
        onclick={() => removePassage(passage.id)}
        class="bg-brand-650 text-brand-50 px-3 py-2 font-bold cursor-pointer rounded-b-md"
      >
        Remove passage ✕
      </button>
    </div>
  {/each}
</div>

{#if loading}
  <div class="flex items-center justify-center gap-2">
    <span class="text-brand-650">Loading ...</span>
    <span class="loader"></span>
  </div>
{/if}