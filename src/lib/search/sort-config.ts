export const SORT_OPTIONS = [
  { key: "id", label: "ID", sortBy: "sort_id:asc" },
  { key: "author_asc", label: "Author A-Z", sortBy: "author:asc,sort_id:asc" },
  {
    key: "author_desc",
    label: "Author Z-A",
    sortBy: "author:desc,sort_id:asc",
  },
  {
    key: "title_asc",
    label: "Title A-Z",
    sortBy: "title_work:asc,sort_id:asc",
  },
  {
    key: "title_desc",
    label: "Title Z-A",
    sortBy: "title_work:desc,sort_id:asc",
  },
  {
    key: "date_asc",
    label: "Date (earliest first)",
    sortBy: "work_date_not_before:asc,sort_id:asc",
  },
  {
    key: "date_desc",
    label: "Date (latest first)",
    sortBy: "work_date_not_before:desc,sort_id:asc",
  },
] as const;

export type SortKey = (typeof SORT_OPTIONS)[number]["key"];

/** The Typesense sort_by string for a sort key. */
export function sortByFor(key: SortKey): string {
  return (
    SORT_OPTIONS.find((o) => o.key === key)?.sortBy ?? SORT_OPTIONS[0].sortBy
  );
}
