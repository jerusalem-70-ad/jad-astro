<script lang="ts">
  import { filters, setDateRange } from "@/stores/jad_store.ts";
  import FilterPanel from "@/components/search/filter-panel.svelte";

  let {
    title = "Year range",
    help = "",
    min = 70,
    max = 1600,
  }: { title?: string; help?: string; min?: number; max?: number } = $props();

  let from = $state<number | null>(null); // what the user is typing
  let to = $state<number | null>(null);

  // Keep the inputs in sync with the store (Reset button, chip "x", ...).
  // These two only change when the DATE RANGE changes, not on any other filter,
  // so typed but unapplied numbers are not wiped by a click somewhere else.
  const storedFrom = $derived($filters.dateRange.from);
  const storedTo = $derived($filters.dateRange.to);

  $effect(() => {
    from = storedFrom;
    to = storedTo;
  });

  // An empty number input can be null OR undefined, so normalise it
  const asNumber = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v) ? v : null;

  const start = $derived(asNumber(from));
  const end = $derived(asNumber(to));
  const error = $derived(
    start !== null && end !== null && start > end
      ? "'To year' must not be smaller than 'From year'."
      : "",
  );

  function apply(event: SubmitEvent) {
    event.preventDefault();
    if (error) return;
    setDateRange({ from: start, to: end });
  }

  function clear() {
    from = null;
    to = null;
    setDateRange({ from: null, to: null });
  }
</script>

<FilterPanel {title} {help}>
  <form class="mt-2 flex flex-col gap-2" onsubmit={apply}>
    <div class="flex gap-2">
      <label class="sr-only" for="date-from">From year</label>
      <input
        id="date-from"
        type="number"
        {min}
        {max}
        step="1"
        placeholder="800"
        bind:value={from}
        class="p-2 border border-neutral-300 rounded-md w-full bg-white"
      />

      <label class="sr-only" for="date-to">To year</label>
      <input
        id="date-to"
        type="number"
        {min}
        {max}
        step="1"
        placeholder="1200"
        bind:value={to}
        class="p-2 border border-neutral-300 rounded-md w-full bg-white"
      />
    </div>

    {#if error}<p class="text-red-600" role="alert">{error}</p>{/if}

    <div class="flex gap-2">
      <button
        type="submit"
        disabled={!!error}
        class="px-3 py-1.5 rounded-md bg-brand-700 text-white disabled:opacity-50"
      >
        Apply
      </button>
      <button
        type="button"
        onclick={clear}
        class="px-3 py-1.5 rounded-md border border-neutral-300 bg-white"
      >
        Clear
      </button>
    </div>
  </form>
</FilterPanel>