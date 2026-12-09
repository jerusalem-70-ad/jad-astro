<!-- dialog for a node in the ChronologicalGraph: clicking a node sets selectedJadId,
     this dialog reads it, fetches that passage's JSON and shows it -->
<script lang="ts">
  import { selectedJadId } from "@/stores/jad_store.ts";
  import { withBasePath } from "@/lib/withBasePath.js";
  import NavLink from "../nav-link.svelte";

  interface PassageData {
    id: number;
    jad_id: string;
    work: { title: string; author: string }[];
    position_in_work: string;
    text_paragraph: string;
  }

  let dialog = $state<HTMLDialogElement>();
  let passage = $state<PassageData | null>(null);
 
  let loading = $state(false);
  let error = $state<string | null>(null);
  
 // recalculated automatically whenever `passage` changes
  const workTitle = $derived(passage?.work?.[0]?.title || "N/A");
  const title = $derived(
    passage?.position_in_work ? `${workTitle} (${passage.position_in_work})` : workTitle
  );
  const author = $derived(passage?.work?.[0]?.author);
  const passageTitle = $derived(author ? `${author}: ${title}` : title);

  // 1. open/close the dialog when the store changes
  $effect(() => {
    if (!dialog) return;
    if ($selectedJadId && !dialog.open) dialog.showModal();
    else if (!$selectedJadId && dialog.open) dialog.close();
  });

  // 2. fetch the passage whenever the selected id changes
  $effect(() => {
    const id = $selectedJadId;

    if (!id) {
      passage = null;
      error = null;
      return;
    }

    const controller = new AbortController();
    loadPassage(id, controller.signal);

    // cleanup: runs before the next fetch starts (or when the component is destroyed)
    return () => controller.abort();
  });
// disselect the node when component is destroyed
  $effect(() => {
  return () => selectedJadId.set(null);
});

  async function loadPassage(id: string, signal: AbortSignal) {
    loading = true;
    error = null;
    passage = null;

    try {
      const response = await fetch(withBasePath(`/data/passages/${id}.json`), { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      passage = await response.json();
    } catch (err) {
      if ((err as Error).name === "AbortError") return; // a newer click replaced this request
      error = "Could not load passage.";
    } finally {
      if (!signal.aborted) loading = false;
    }
  }
</script>

<dialog
  bind:this={dialog}
  onclose={() => selectedJadId.set(null)}
  class="w-1/4 h-145 space-y-2 rounded-lg bg-brand-50 pb-3 shadow-2xl"
>
  {#if loading}
    <p class="p-4 text-brand-650">Loading ...</p>
  {:else if error}
    <p class="p-4 font-bold text-brand-600">{error}</p>
  {:else if passage}
    <div class="h-full grid grid-rows-[auto_1fr_auto] gap-4  bg-brand-50">
      <h2 class="text-lg text-brand-50 bg-brand-700 p-4 flex justify-between">
        <NavLink
          href={`/data/passages/${passage.jad_id}`}
          onclick={() => selectedJadId.set(null)}
          class="font-semibold underline underline-offset-4 hover:text-brand-200 transition"
        >
          (#{passage.id}){" "}
          {passageTitle}
        </NavLink>        
      </h2>
    

      <div class="text-brand-700 italic p-4 max-h-100 overflow-y-auto">
        {passage.text_paragraph || "No text available."}
      </div>

      <div class="flex justify-between">
        <NavLink
          href={`/data/passages/${passage.jad_id}`}
           onclick={() => selectedJadId.set(null)}
          class="mx-auto block cursor-pointer rounded-md border border-neutral-300 bg-brand-400 px-3 py-1.5 text-sm font-bold text-brand-50 transition hover:bg-brand-500"
        >
          See passage's details
        </NavLink>
         <NavLink
          href={`/tools/text-comparisons/${passage.jad_id}`}
          class="mx-auto block cursor-pointer rounded-md border border-neutral-300 bg-brand-400 px-3 py-1.5 text-sm font-bold text-brand-50 transition hover:bg-brand-500"
        >
          Compare related passages
        </NavLink>
        <button
          onclick={() => selectedJadId.set(null)}
          class="mx-auto block cursor-pointer rounded-md border border-neutral-300 bg-brand-600 px-3 py-1.5 text-sm font-bold text-brand-50 transition hover:bg-brand-500"
        >
          <span class="h-4 w-4">×</span> Close
        </button>
      </div>
    </div>
  {/if}

</dialog>