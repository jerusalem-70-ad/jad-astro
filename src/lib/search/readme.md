# Search architecture

Technical notes on how the search works: Typesense backend, a custom Svelte 5 filter system, and a coupling with the NoSketch Engine (linguistic search).

## 1. Why move away from InstantSearch

Started with Typesense as the backend, InstantSearch.js with the Typesense adapter, and the Algolia widgets in the frontend. We replaced the widgets and the library for these reasons:

- **Styling.** The widgets ship their own CSS, ended up with a long block in `global.css`.
- **Accessibility.** The widgets have accessibility problems.
- **Custom widgets.** Needed a year-range filter with overlap logic, and hierarchical facets in a custom order (the books of the Bible, liturgical feast according to liturgical year starting from Advent).
- **AND / OR per filter.** `refinementList` has an `operator` option (`'and'` or `'or'`), but it is fixed in code when the widget is created. We wanted a switch the user can use at runtime.
- **NOT (exclude).** There is no built-in widget. (would have meant a custom connector that should be translated by the adapter to typsense native `:!=` filter).
- **All ids, not only one page of hits.** The dashboard needs the ids of all matching passages. Typesense returns max 250 hits per page and InstantSearch works page by page, so extra requests are needed.
- **Typesense filters for the NoSketch search.** The linguistic search has to be restricted by the same filters.
- **Search state across pages.** Filters have to survive the navigation from a search page to the dashboard.

Each of these meant working around the adapter, so the app now calls Typesense directly.

## 2. Overview

The store is the single source of truth, and components are views.

```
filter-config.ts ─▶ SearchPanel / Filter / FilterTree      (UI, rendered from config)
                          │ actions (toggleValue, setMode, setQuery, ...)
                          ▼
                    filters store  (jad_store.ts)
                          │
SearchController ◀────────┘   one per page; subscribes to filters + allowedIds
   │  debounce, race tokens
   ▼
typsense-search.ts   filters ─▶ filter_by, POST multi_search
   │
   ▼
search-state.ts      results, facetCounts, masterLists, allowedIds, filteredIds, noskeQuery
```

The same `SearchPanel` runs on the dashboard, the advanced search, the passage-detail aside and the linguistic search. The differences are the `filterKeys` prop and the controller mode.

## 3. Building blocks

### State (`jad_store.ts`, `search-state.ts`)

The `filters` store holds the selected values per field, the operator (`OR`/`AND`) and the exclude flag (`NOT`) per field, `dateRange`, `query` and `sort`. Components only call actions: `toggleValue`, `setValues`, `setMode`, `setDateRange`, `setQuery`, `setSort`, `resetFilters`. They never build queries themselves.

Result stores live in `search-state.ts`: `results`, `facetCounts`, `masterLists` (all values, loaded once, unfiltered), `expanded` (open tree nodes), `allowedIds`, `filteredIds`, `noskeQuery`.

### Declarative config (`filter-config.ts`)

Every list filter is one entry:

```ts
{ key: "bibl_ref", facet: "biblical_ref_lvl0", childFacet: "biblical_ref_lvl1",
  title: "Biblical References", modes: ["OR", "AND", "NOT"] }
```

`modes` decides which buttons a filter shows (none, only NOT, or operator and NOT). `childFacet` marks a hierarchical filter. The panel and the `filter_by` builder both read this list, so a new filter is one new entry.

### Query layer (`typsense-search.ts`)

Pure functions, no UI.

- `filter_by` is built from the store: `field:=[...]` for OR, `field:=a && field:=b` for AND, `field:!=[...]` for NOT.
- Dates use overlap semantics: a work matches if `not_before <= to` and `not_after >= from`.
- Hierarchical values are stored as path strings (`"Lk > 019|19"`). Level 0 (book) and level 1 (chapter) are filtered on their own fields. Chapters are loaded lazily when a book is expanded. The part before `|` is a sort key, so books follow the Bible order.
- Requests go through `multi_search` via POST, because long `id:=[...]` lists exceed URL limits.
- For OR and NOT filters, facet counts are computed without that filter's own selection ("disjunctive faceting"), so the other options stay visible.

### Controller (`search-controller.svelte`)

Exactly one per page, and the only code that talks to Typesense. It subscribes to `filters` and `allowedIds`, debounces typing (250 ms), and protects against out-of-order responses with run tokens. With `collectIds` it also collects the ids of all matching passages (paginated in parallel, ids only), which the dashboard and the NoSketch coupling need.

### UI components

`SearchPanel`, `Filter`, `FilterTree`, `FilterDateRange`, `FilterModes`, `CurrentFilters`, `SearchQuery`, `SearchSort`, `SearchHits`. They read stores and call actions. Hit snippets use Typesense highlighting, with a fallback to the normalized text field.

## 4. NoSketch coupling

Two stores, two directions, so nothing loops:

```
new query:  NoSketch ──ids──▶ allowedIds ──▶ Typesense  (counts only within these ids)
filter:     filters ──▶ Typesense ──ids──▶ filteredIds ──▶ NoSketch
```

- On a new query, NoSketch returns all passages with a hit (frequency list grouped by `chapter.uri`). They go into `allowedIds`, and Typesense counts the filters only within them.
- When a filter changes, Typesense writes the matching ids to `filteredIds`. The NoSketch class subscribes to it and repeats the concordance search, restricted with `within <chapter uri="…"/>`.
- The ids request runs only once per query. Filter changes and pagination reuse it.

## 5. Lifecycle (`lifecycle.ts`)

Stores are module singletons, so they survive Astro's client-side navigation. That is wanted for navigating search pages → dashboard, but not for navigating elsewhere. One global listener on `astro:before-preparation` decides:

- **Keep** the state for search pages → dashboard, and passage page → passage page (the aside persists between detail pages).
- **Clear** everything (filters, query, `allowedIds`, `filteredIds`, `noskeQuery`) on any other transition.

`CurrentFilters` shows the selected filters and the text queries as chips (the Typesense query and the NoSketch query), each with its own reset button.

## 6. Trade-offs

- More code to maintain (query builder, tree, state handling). In exchange control the UI, the accessibility and the semantics (AND/OR/NOT, overlap dates, custom order).
- (Over?)-comlicated state handling : race tokens, and the id handover with NoSketch.

## 7. Is Astro still the right framework?

For the site, yes. Most of it is static content, which Astro does best. The search is the exception:

- Islands are isolated by design, so shared state has to go through module-level stores.
- Client-side navigation keeps that state alive, so we needed the lifecycle file to clear it.
- `transition:persist` made possible to keep the state of one island.
