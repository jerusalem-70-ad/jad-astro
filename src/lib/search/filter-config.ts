import type { OperatorKey, FilterMode } from "@/types/store";

// for hierarchical filter the > between the parts of a path: "Lk > 019|19"
export const HIERARCHY_SEPARATOR = " > ";

export interface ListFilterConfig {
  key: OperatorKey; // key in the store
  facet: string; // field name in Typesense
  childFacet?: string; // the lvl0 for hierarchical filters:
  title: string;
  help?: string;
  modes: FilterMode[]; // which buttons to show; [] = none for operator AND/OR and exlude NOT
  searchable?: boolean; // default true
}
// config for the 'simple' filters (not date-range or conectedness)
export const LIST_FILTERS: ListFilterConfig[] = [
  {
    key: "status",
    facet: "status",
    title: "Status",
    searchable: false,
    modes: [],
    help: "Shows the status of the entry",
  },
  {
    key: "authors",
    facet: "work.author.name",
    title: "Authors",
    modes: ["NOT"],
  },
  { key: "works", facet: "work.title", title: "Works", modes: ["NOT"] },
  { key: "genres", facet: "work.genre", title: "Genres", modes: ["NOT"] },
  {
    key: "keywords",
    facet: "keywords",
    title: "Keywords",
    modes: ["OR", "AND", "NOT"],
  },
  {
    key: "clusters",
    facet: "cluster",
    title: "Clusters",
    help: "Passages are thematically analysed and grouped in clusters.",
    modes: ["NOT"],
  },
  {
    key: "place",
    facet: "work.author.place.value",
    title: "Place",
    modes: ["NOT"],
    help: "Place where the work was written.",
  },
  {
    key: "century",
    title: "Century",
    facet: "work.date.century",
    help: "Century when the work was written.",
    modes: ["OR", "AND", "NOT"],
  },
  {
    key: "manuscripts",
    title: "Manuscripts",
    facet: "manuscripts",
    help: "Manuscripts containing the passages.",
    modes: ["OR", "AND", "NOT"],
  },
  {
    key: "lit_ref",
    title: "Liturgical References",
    facet: "liturgical_references",
    help: "References to liturgical feasts detected in the passages.",
    modes: ["OR", "AND", "NOT"],
  },
  {
    key: "bibl_ref", // hierarchical
    facet: "biblical_ref_lvl0",
    childFacet: "biblical_ref_lvl1",
    title: "Biblical References",
    help: "References to Biblical texts detected in the passages.",
    modes: ["OR", "AND", "NOT"],
  },
  {
    key: "comm_bible", // hierarchical
    facet: "comm_bible_lvl0",
    childFacet: "comm_bible_lvl1",
    title: "Commented Bible",
    help: "Biblical place commented upon in the passages",
    modes: ["OR", "AND", "NOT"],
  },
];
