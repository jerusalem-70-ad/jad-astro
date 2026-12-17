<script lang="ts">
  import { tick } from "svelte";
  import {withBasePath} from "@/lib/withBasePath.js";
import PassageCard from "@/components/passage-card.svelte"

interface PassageData {
  id: number,
  jad_id: string,
  work: {title: string, author: string}[],
  position_in_work: string,
  text_paragraph: string
}

  
  let selectedPassages : PassageData[] = [];
  let inputId = "";
  let loading = false;
  let error : string | null = null;
  let statusMessage = ""
  

async function findPassageById(id: string) {
  try {
    const response = await fetch(withBasePath(`/data/passages/jad_occurrence__${id}.json`));
    if (!response.ok) {
      throw new Error("Passage not found");
    }
    const data : PassageData = await response.json();
return data;
  } 
  catch (error) {
    console.error("Error fetching passage:", error);
    return null;  
  }
}


 async function loadPassage(event: SubmitEvent & { currentTarget: EventTarget & HTMLFormElement}) {
		event.preventDefault(); 
  loading = true;
  error = null;
  const inputIdTrimmed = inputId.trim();
  if (!inputIdTrimmed) {
    error = "Please enter a passage ID.";
    loading = false;
    return;
  }

  const foundPassage = await findPassageById(inputIdTrimmed);

  if (!foundPassage) {
    error = "Passage not found.";
    statusMessage = `Passage ${inputIdTrimmed} not found.`;
    loading = false;
    return;
  }

 if (selectedPassages.some((p) => p.id === foundPassage.id)) {
  error = `Passage ${foundPassage.id} is already added.`;
  statusMessage = error;
  loading = false;
  return; // stop here, don't add it again
}

    selectedPassages = [...selectedPassages, foundPassage];
    statusMessage = `Passage ${foundPassage.id} added.`;
    error = null;
    inputId = "";
    loading = false;

    await tick(); // wait for the DOM to update
    document.getElementById(`card-${foundPassage.id}`)
      ?.querySelector<HTMLAnchorElement>("h2 a")
      ?.focus();
  };  

  function removePassage(id: number) {
    selectedPassages = selectedPassages.filter(p => p.id !== id);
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
  <p class="text-sm text-neutral-700">If you want to add another passage to compare with, search for the passage using the left sidebar (search by author, work or text query) and enter the passage's number in the input box here.</p>
</div>
  {#if error}
    <p class="text-brand-600 font-bold">{error}</p>
  {/if}
  <p class="sr-only" aria-live="polite">
  {statusMessage}
</p>
 <div class="w-full grid grid-cols-[repeat(auto-fit,minmax(400px,1fr))] gap-3 items-start">
      {#each selectedPassages as passage}    
      <div id="card-{passage.id}" class={`grid `} >
        
            <PassageCard  passage={passage} />
            <button onclick={() => removePassage(passage.id)}
                class="bg-brand-650 text-brand-50 px-3 py-2 font-bold cursor-pointer rounded-b-md">
              <span>Remove passage ✕</span>
            </button>
       
    </div>
    {/each}
</div>

 {#if loading}
      <div class="flex items-center justify-center gap-2 ">
        <span class="text-brand-650">Loading ... </span>
        <span class="loader"></span>
      </div>
    {/if}