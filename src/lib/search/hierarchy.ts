import { HIERARCHY_SEPARATOR } from "@/lib/search/filter-config.ts";
import { NOVA_VULGATA_ORDER } from "@/lib/search/utils";

const bookOrder = NOVA_VULGATA_ORDER as Record<string, number>;

/** "Lk > 019|19" is a chapter, "Lk" is a book */
export const isChild = (path: string) => path.includes(HIERARCHY_SEPARATOR);

/** The book of a path: "Lk > 019|19" -> "Lk", "Lk" -> "Lk" */
export const parentOf = (path: string) => path.split(HIERARCHY_SEPARATOR)[0];

// "019|19" -> "19" (the part before the | is only a sort key)
const stripSortKey = (segment: string) =>
  segment.includes("|") ? segment.split("|")[1] : segment;

/** Last part, readable: "Lk > 019|19" -> "19" */
export const labelOf = (path: string) => {
  const parts = path.split(HIERARCHY_SEPARATOR);
  return stripSortKey(parts[parts.length - 1]);
};

/** The whole path, readable: "Lk > 019|19" -> "Lk > 19" */
export const displayPath = (path: string) =>
  path.split(HIERARCHY_SEPARATOR).map(stripSortKey).join(HIERARCHY_SEPARATOR);

// Books in the order of NOVA_VULGATA_ORDER, unknown books at the end (A-Z)
const orderOf = (book: string) => bookOrder[book] ?? Number.MAX_SAFE_INTEGER;
export const compareBooks = (a: string, b: string) =>
  orderOf(a) - orderOf(b) || a.localeCompare(b);

// "Lk > 002|2" before "Lk > 019|19": the padded number sorts correctly
export const compareChapters = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true });
