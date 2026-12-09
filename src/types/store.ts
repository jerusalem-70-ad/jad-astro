import type { SortKey } from "@/lib/search/sort-config";
export type FilterOperator = "AND" | "OR";

// What the user can pick in the UI. NOT is not an operator in the store:
// it is saved as a separate "excludes" flag (see Filters.excludes).
export type FilterMode = FilterOperator | "NOT";

// The list fields that can have an operator / exclude flag.
// (rec_id is a list too, but has no operator, so it is not in here.)
export type OperatorKey =
  | "authors"
  | "works"
  | "genres"
  | "keywords"
  | "place"
  | "century"
  | "lit_ref"
  | "bibl_ref"
  | "manuscripts"
  | "connectedness"
  | "status"
  | "clusters"
  | "comm_bible";

export interface DateRange {
  from: number | null; // null = no lower limit
  to: number | null; // null = no upper limit
}

export interface Filters {
  // list filters: the selected values
  authors: string[];
  works: string[];
  genres: string[];
  keywords: string[];
  place: string[];
  century: string[];
  lit_ref: string[];
  bibl_ref: string[];
  comm_bible: string[];
  manuscripts: string[];
  rec_id: string[];
  clusters: string[];
  connectedness: string[];
  status: string[];

  // other filters
  query: string;
  sort: SortKey;
  dateRange: DateRange;

  // OR / AND for each list field
  operators: Record<OperatorKey, FilterOperator>;

  // true = exclude passages matching the selected values (the "NOT" button)
  excludes: Record<OperatorKey, boolean>;
}

// Every key of Filters whose value is a string[] (authors, works, rec_id, ...)
export type ListKey = {
  [K in keyof Filters]: Filters[K] extends string[] ? K : never;
}[keyof Filters];

export type FilterKey = ListKey | "dateRange";
