<script lang="ts">
  import { filters } from "@/stores/jad_store.ts";
  import type { DateRange } from "@/types/store";
  import FilterPanel from "@/components/search/filter-panel.svelte";


  export let title: string = "Year range";
  export let min: number = 70;
  export let max: number = 1600;

  let from: number | null = null; // what the user is typing
  let to: number | null = null;

  let help: string =""

  // An empty number input can be null OR undefined, so normalise it
  const asNumber = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v) ? v : null;

  // Keep inputs in sync with the store (Reset button, chip "x", etc.)
  let lastSynced = "";
  function syncFromStore(range: DateRange) {
    const key = `${range.from}|${range.to}`;
    if (key === lastSynced) return; // another filter changed, ignore
    lastSynced = key;
    from = range.from;
    to = range.to;
  }
  $: syncFromStore($filters.dateRange);

  $: start = asNumber(from);
  $: end = asNumber(to);
  $: error =
    start !== null && end !== null && start > end
      ? "'To year' must not be smaller than 'From year'."
      : "";

  function apply() {
    if (error) return;
    filters.update((f) => ({ ...f, dateRange: { from: start, to: end } }));
  }

  function clear() {
    from = null;
    to = null;
    filters.update((f) => ({ ...f, dateRange: { from: null, to: null } }));
  }
</script>
<FilterPanel {title} {help}>

    <form class="mt-2 flex flex-col gap-2" on:submit|preventDefault={apply}>
      <div class="flex gap-2">
        <label class="sr-only" for="date-from">From year</label>
        <input id="date-from" type="number" {min} {max} step="1" placeholder="800"
          bind:value={from} class="p-2 border border-neutral-300 rounded-md w-full bg-white" />

        <label class="sr-only" for="date-to">To year</label>
        <input id="date-to" type="number" {min} {max} step="1" placeholder="1200"
          bind:value={to} class="p-2 border border-neutral-300 rounded-md w-full bg-white" />
      </div>

      {#if error}<p class="text-red-600" role="alert">{error}</p>{/if}

      <div class="flex gap-2">
        <button type="submit" disabled={!!error}
          class="px-3 py-1.5 rounded-md bg-brand-700 text-white disabled:opacity-50">Apply</button>
        <button type="button" on:click={clear}
          class="px-3 py-1.5 rounded-md border border-neutral-300 bg-white">Clear</button>
      </div>
    </form>
</FilterPanel>