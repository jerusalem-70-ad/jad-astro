// Data preparation for the bibl-refs scatter charts.
// use biblicalRefsForCharts.json -> scatter chart on 3 level
// 1. showing refs from the whole bible (x axis are books),
// 2. refs from a selected book (x axis are chapters)
// 3. refs from a selected chapter (x axis are verses)
// levels are controled by a selected in the container.svelte
//  1) prepareStaticData(): things that never change (computed ONCE)
//  2) buildPoints():       the points for ONE chart, depending on the selection
import {
  extractBookAbbreviation,
  parseChapterVerse,
  NOVA_VULGATA_ORDER,
} from "@/lib/search/utils.js";
import type { PassageForBiblRefs } from "@/types/index";

export type YValue = string | number | undefined;

// "book"    -> x = books,    nothing selected
// "chapter" -> x = chapters, a book is selected
// "verse"   -> x = verses,   a book AND a chapter are selected
export type Level = "book" | "chapter" | "verse";

export interface HeatmapPoint {
  value: [x: string | number, y: YValue]; // [x, y] as ECharts expects
  jad_id: PassageForBiblRefs["jad_id"];
  label: string; // text for the tooltip, e.g. "Lk. 19,41-44"
  count: number; // how many citations this dot stands for
  title: PassageForBiblRefs["workTitle"];
  notBefore: PassageForBiblRefs["date"][number]["notBefore"];
  notAfter: PassageForBiblRefs["date"][number]["notAfter"];
  genre: PassageForBiblRefs["genre"];
  cluster: string | undefined;
}

export function getLevel(book: string, chapter: number | ""): Level {
  if (!book) return "book";
  if (chapter === "") return "chapter";
  return "verse";
}

// ─────────────────────────────────────────────
// 1) static data
// ─────────────────────────────────────────────
// palette for the genres of passages in the charts legend
export const PALETTE = [
  "#4e79a7",
  "#f28e2b",
  "#e15759",
  "#76b7b2",
  "#59a14f",
  "#edc948",
  "#b07aa1",
  "#ff9da7",
  "#9c755f",
  "#17becf",
];
export const MINOR_COLOR = "#bdbdbd";

export function prepareStaticData(passages: PassageForBiblRefs[]) {
  // book -> set of chapters that occur
  const booksMap = new Map<string, Set<number>>();
  for (const p of passages) {
    for (const ref of p.biblRefs) {
      const book = extractBookAbbreviation(ref);
      if (!book) continue;
      const { chapter } = parseChapterVerse(ref, book);
      if (chapter === null) continue;
      if (!booksMap.has(book)) booksMap.set(book, new Set());
      booksMap.get(book)!.add(chapter);
    }
  }
  // books in the x axsi must be order by the bible
  const rank = (book: string): number =>
    NOVA_VULGATA_ORDER[book as keyof typeof NOVA_VULGATA_ORDER] ??
    Number.MAX_SAFE_INTEGER;
  const books = [...booksMap.keys()].sort(
    (a, b) => rank(a) - rank(b) || a.localeCompare(b),
  );

  // the y axis is years based on the work dates
  // one random year per work + the set of genres
  const yearByWork = new Map<string, number>();
  const genreCounts = new Map<string, number>(); // genre -> number of passages

  for (const p of passages) {
    const { notBefore, notAfter } = p.date[0];
    yearByWork.set(
      p.jad_id,
      Math.round(notBefore + Math.random() * (notAfter - notBefore)),
    );
    genreCounts.set(p.genre, (genreCounts.get(p.genre) ?? 0) + 1);
  }
  const genreList = [...genreCounts] // Map -> [["letter", 120], ["sermon", 80], ...]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) // most frequent first; ties alphabetical
    .slice(0, PALETTE.length) // keep the top 10 (one per colour)
    .map(([genre]) => genre) // [genre, count] -> genre
    .sort((a, b) => a.localeCompare(b)); // legend alphabetical

  const colorByGenre = new Map(genreList.map((g, i) => [g, PALETTE[i]]));
  // fixed y-axis range for the date chart
  const allYears = passages.flatMap((p) =>
    p.date.flatMap((d) => [d.notBefore, d.notAfter]),
  );
  const yMin = Math.floor(Math.min(...allYears) / 100) * 100;
  const yMax = Math.ceil(Math.max(...allYears) / 100) * 100;

  // fixed category list for the cluster chart, order by dateFrom
  const clusterMap = new Map<string, number>();
  for (const p of passages) {
    const c = p.cluster?.[0];
    if (!c) continue;
    if (!clusterMap.has(c.value)) {
      clusterMap.set(c.value, Number(c.dateFrom) || Infinity);
    }
  }
  const clusters = [...clusterMap]
    .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
    .map(([value]) => value);

  return {
    booksMap,
    books,
    yearByWork,
    genreList,
    colorByGenre,
    yMin,
    yMax,
    clusters,
  };
}

export type StaticData = ReturnType<typeof prepareStaticData>;

// ─────────────────────────────────────────────
// 2) points: ONE function for all three levels
// ─────────────────────────────────────────────
// getY(passage) => the y value for this passage (a year, or a cluster string)
export function buildPoints(
  passages: PassageForBiblRefs[],
  level: Level,
  book: string,
  chapter: number | "",
  getY: (p: PassageForBiblRefs) => YValue,
): HeatmapPoint[] {
  const grouped = new Map<string, HeatmapPoint>();

  for (const p of passages) {
    const y = getY(p);

    for (const ref of p.biblRefs) {
      const refBook = extractBookAbbreviation(ref);
      if (!refBook) continue;
      // chapter & verse level only look at the selected book
      if (level !== "book" && refBook !== book) continue;

      // values for x axis and a label for the tooltip
      let x: string | number;
      let label: string;

      if (level === "book") {
        x = refBook;
        label = refBook;
      } else {
        const { chapter: ch, verse } = parseChapterVerse(ref, refBook);
        if (ch === null) continue;

        if (level === "chapter") {
          x = ch;
          label = `${refBook} ${ch}`;
        } else {
          // verse level: only the selected chapter, and the ref must have a verse
          if (ch !== chapter || !verse) continue;
          x = parseInt(verse.split("-")[0]); // "41-44" -> 41
          label = `${refBook} ${ch},${verse}`;
        }
      }

      // one dot per work per x position; more citations -> bigger dot
      const key = `${p.jad_id}|${x}`;
      const entry = grouped.get(key);
      if (entry) {
        entry.count += 1;
      } else {
        grouped.set(key, {
          value: [x, y],
          jad_id: p.jad_id,
          label,
          count: 1,
          title: p.workTitle,
          notBefore: p.date[0].notBefore,
          notAfter: p.date[0].notAfter,
          genre: p.genre,
          cluster: p.cluster?.[0]?.value,
        });
      }
    }
  }
  return [...grouped.values()];
}

// numbers for the subtitle. points are grouped, so add up `count`
export function summarize(points: HeatmapPoint[]) {
  return {
    citations: points.reduce((sum, pt) => sum + pt.count, 0),
    passages: new Set(points.map((pt) => pt.jad_id)).size,
  };
}
