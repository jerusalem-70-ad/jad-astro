<script lang="ts">
  import EChart from "@/components/visualisations/bibl-refs/chart-wrapper.svelte";
  import {
    prepareStaticData, buildPoints, getLevel, summarize, type Level,
  } from "@/components/visualisations/bibl-refs/plot-data.ts";
  import { makeOption, type Mode } from "@/components/visualisations/bibl-refs/chart-options.ts";
  import type { PassageForBiblRefs } from "@/types/index";

  let { passagesForBibleRefs }: { passagesForBibleRefs: PassageForBiblRefs[] } = $props();

  // static data, computed ONCE
  const S = prepareStaticData(passagesForBibleRefs);

  // ── selection state ──
  // "" = nothing selected
  let selectedBook = $state("");
  let selectedChapter = $state<number | "">("");
  let selectedMode = $state<Mode>("date");

  const level = $derived<Level>(getLevel(selectedBook, selectedChapter));
  const chapters = $derived([...(S.booksMap.get(selectedBook) ?? [])].sort((a, b) => a - b));

  // a new book means the old chapter is no longer valid
  function onBookChange() {
    selectedChapter = "";
  }

  const modes: { value: Mode; hint: string }[] = [
    { value: "date", hint: "Switch to Bible References-Date Chart" },
    { value: "cluster", hint: "Switch to Bible References-Cluster Chart" },
  ];

  // ── one option per mode ──
  function optionFor(mode: Mode) {
    const getY =
      mode === "date"
        ? (p: PassageForBiblRefs) => S.yearByWork.get(p.jad_id)
        : (p: PassageForBiblRefs) => p.cluster?.[0]?.value;

    const points = buildPoints(passagesForBibleRefs, level, selectedBook, selectedChapter, getY);
    const { citations, passages } = summarize(points);

    const title =
      level === "book" ? "Biblical citations by book"
      : level === "chapter" ? selectedBook
      : `${selectedBook} ${selectedChapter}`;

    return makeOption(points, S, {
      level,
      mode,
      title,
      subtitle: `${citations} citations in ${passages} passages`,
    });
  }

  const dateOption = $derived(optionFor("date"));
  const clusterOption = $derived(optionFor("cluster"));
</script>

<div class="flex flex-col min-w-0 gap-3 lg:p-10 p-3 border rounded-lg bg-white shadow-2xl">
  <div class="flex justify-between gap-4 items-start min-w-0">
    <div class="border border-gray-300 rounded-lg pl-2 pr-1 py-1 flex items-center gap-2 bg-brand-500/70">
      <label for="bible-select" class="text-white font-semibold text-xl">Bible Book</label>
      <select
        id="bible-select"
        bind:value={selectedBook}
        onchange={onBookChange}
        class="flex-1 text-brand-700 text-lg font-mono font-semibold rounded-lg py-1.5 px-2 bg-brand-50"
      >
        <option value="">All books</option>
        {#each S.books as b}
          <option value={b}>{b}</option>
        {/each}
      </select>

      <label for="chapter-select" class="text-white font-semibold text-xl">Chapter</label>
      <select
        id="chapter-select"
        bind:value={selectedChapter}
        disabled={!selectedBook}
        class="flex-1 text-brand-700 text-lg font-mono font-semibold rounded-lg py-1.5 px-2 bg-brand-50 disabled:opacity-50"
      >
        <option value="">All chapters</option>
        {#each chapters as c}
          <option value={c}>{c}</option>
        {/each}
      </select>
    </div>

    <div class="justify-self-end p-2" role="group" aria-label="Select chart mode">
      {#each modes as m}
        <button
          type="button"
          onclick={() => (selectedMode = m.value)}
          title={m.hint}
          class="px-3 py-1 font-semibold first:rounded-l-md last:rounded-r-md uppercase shadow-sm
            {selectedMode === m.value
              ? 'bg-brand-700 text-white'
              : 'bg-brand-600/60 text-white hover:bg-brand-500'}"
        >
          {m.value}
        </button>
      {/each}
    </div>
  </div>

  <EChart option={dateOption} group="refs" class={selectedMode === "cluster" ? "hidden" : "w-full h-225"} />
  <EChart option={clusterOption} group="refs" class={selectedMode === "date" ? "hidden" : "w-full h-225"} />
</div>