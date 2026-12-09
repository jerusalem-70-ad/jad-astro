<script lang="ts">
  import FilterPanel from "@/components/search/filter-panel.svelte";
  import FilterModes from "@/components/search/filter-modes.svelte";
  import { filters, toggleValue } from "@/stores/jad_store.ts";
  import { expanded, toggleBranch } from "@/lib/search/search-state.ts";
  import {
    isChild,
    parentOf,
    labelOf,
    compareBooks,
    compareChapters,
  } from "@/lib/search/hierarchy.ts";
  import type { FilterMode, OperatorKey } from "@/types/store";

  interface Props {
    title: string;
    field: OperatorKey;
    items: { name: string }[]; // flat list of paths: books AND the chapters loaded so far
    counts?: Record<string, number>;
    modes?: FilterMode[];
    help?: string;
    searchable?: boolean;
  }

  let {
    title,
    field,
    items,
    counts = {},
    modes = [],
    help = "",
    searchable = true,
  }: Props = $props();

  const PAGE_SIZE = 40;

  let query = $state("");
  let visibleCount = $state(PAGE_SIZE);

  // ---------- What is selected / open ----------
  const selected = $derived(new Set($filters[field]));
  const openBooks = $derived($expanded[field] ?? []);

  // Books that are selected, or have a selected chapter: they are never hidden
  const activeBooks = $derived(new Set([...selected].map(parentOf)));

  // ---------- Build the tree from the flat list of paths ----------
  const tree = $derived.by(() => {
    const books: string[] = [];
    const chapters = new Map<string, string[]>();

    for (const { name } of items) {
      if (!isChild(name)) {
        books.push(name);
      } else {
        const parent = parentOf(name);
        const list = chapters.get(parent) ?? [];
        list.push(name);
        chapters.set(parent, list);
      }
    }

    books.sort(compareBooks);
    for (const list of chapters.values()) list.sort(compareChapters);

    return { books, chapters };
  });

  // ---------- What is shown ----------
  const matching = $derived(
    tree.books.filter(
      (b) => b.toLowerCase().includes(query.toLowerCase()) || activeBooks.has(b),
    ),
  );
  const visibleBooks = $derived(
    matching.filter((b, i) => i < visibleCount || activeBooks.has(b)),
  );

  const isDisabled = (path: string) => (counts[path] ?? 0) === 0 && !selected.has(path);
</script>

<FilterPanel {title} {help}>
  <div class="max-h-72 overflow-y-auto pr-1">
    {#if searchable}
      <input
        type="search"
        aria-label={`Search ${title}`}
        placeholder={`Search ${title.toLowerCase()}...`}
        bind:value={query}
        oninput={() => (visibleCount = PAGE_SIZE)}
        class="mt-2 p-2 border border-neutral-300 rounded-md w-full bg-white"
      />
    {/if}

    <ul class="mt-2 space-y-1">
      {#each visibleBooks as book (book)}
        {@const open = openBooks.includes(book)}
        <li>
          <div class="flex items-center gap-1">
            <button
              type="button"
              aria-expanded={open}
              aria-label={`${open ? "Collapse" : "Expand"} ${book}`}
              onclick={() => toggleBranch(field, book)}
              class="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded hover:bg-white"
            >
              <svg
                class="h-3 w-3 text-neutral-500 transition-transform"
                class:rotate-90={open}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
              </svg>
            </button>

            <label class="flex items-center gap-2">
              <input
                type="checkbox"
                disabled={isDisabled(book)}
                checked={selected.has(book)}
                onchange={() => toggleValue(field, book)}
              />
              <span class:font-semibold={activeBooks.has(book)}>
                {book}
                <span class="text-neutral-700">({counts[book] ?? 0})</span>
              </span>
            </label>
          </div>

          {#if open}
            <ul class="mt-1 ml-7 space-y-1">
              {#each tree.chapters.get(book) ?? [] as chapter (chapter)}
                <li>
                  <label class="flex items-center gap-2">
                    <input
                      type="checkbox"
                      disabled={isDisabled(chapter)}
                      checked={selected.has(chapter)}
                      onchange={() => toggleValue(field, chapter)}
                    />
                    <span>
                      {labelOf(chapter)}
                      <span class="text-neutral-700">({counts[chapter] ?? 0})</span>
                    </span>
                  </label>
                </li>
              {:else}
                <li class="text-neutral-500">Loading…</li>
              {/each}
            </ul>
          {/if}
        </li>
      {/each}
    </ul>

    <div class="flex justify-between px-2 py-1">
      {#if visibleCount < matching.length}
        <button
          type="button"
          onclick={() => (visibleCount += PAGE_SIZE)}
          class="mt-2 text-brand-700 cursor-pointer underline underline-offset-2 hover:text-brand-500"
        >
          Show more
        </button>
      {/if}
      {#if visibleCount > PAGE_SIZE}
        <button
          type="button"
          onclick={() => (visibleCount = Math.max(PAGE_SIZE, visibleCount - PAGE_SIZE))}
          class="mt-2 text-brand-700 cursor-pointer underline underline-offset-2 hover:text-brand-500"
        >
          Show less
        </button>
      {/if}
    </div>

    <FilterModes {field} {modes} />
  </div>
</FilterPanel>