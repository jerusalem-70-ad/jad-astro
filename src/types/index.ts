// Node types for the transmission graph
export type NodeType = "current" | "ancestor" | "descendant" | "regular";
import type { PreparedNode } from "@/lib/graph/prepareGraph";

// Basic node information
export interface GraphNode {
  name: string;
  id: number;
  work: string;
  author: string;
  dateNotBefore: number | null;
  dateNotAfter: number | null;
  passage: string;
  jad_id: string;
  depth: number;
  nodeType: string;
  degree?: number;
  x: number;
  y?: number;
}

// graph link in passages.json
export interface GLink {
  source: number;
  target: number;
  depth?: number;
  type?: string;
}

// graph link in passage-graph
export interface GraphLink {
  source: string;
  target: string;
}

export interface Graph {
  nodes: GraphNode[];
  links: GraphLink[];
}

// Complete graph structure for passages.json
export interface TransmissionGraph {
  id: number;
  graph: {
    nodes: GraphNode[];
    links: GLink[];
  };
  metadata: {
    ancestorCount: number;
    descendantCount: number;
    allRelatedPassages: number;
  };
}

// Language interface
export interface Language {
  id: number;
  value: string;
  color: string;
}

// Reference interfaces for biblical refs in passages
export interface Reference {
  id: number;
  jad_id: string;
  value: string;
  name?: string;
  text: string;
  nova_vulgata_url: string;
  key: number;
}

export interface BiblicalReference extends Reference {
  related_passages: ReferencePassage[];
  description: string | null;
  prev: Navigation;
  next: Navigation;
}
export interface LiturgicalReference {
  id: number;
  jad_id: string;
  name: string;
  description: string | null;
  related_passages: [
    {
      id: number;
      jad_id: string;
      passage?: string;
      label?: string;
      work: string;
      author: string;
      position_in_work: string;
      author_certainty: boolean;
    },
  ];
  prev: Navigation;
  next: Navigation;
}

interface ReferenceAuthor {
  id?: number;
  name: string;
  jad_id: string;
  alt_name?: string | null;
  place?: Place[];
}

// Author interface
export interface Author {
  jad_id: string;
  name: string;
  alt_name?: string | null;
  place: Place[];
  occupation: string;
}

export interface AuthorFull extends Author {
  gnd_url: string;
  notes?: string | null;
  lebensdaten?: string | null;
  date_of_birth?: string | null;
  date_of_death?: string | null;
  rawDates?: OrigDate[] | null;
  origDates: string;
  id: number;
  works: Work[];
  alt_name?: string | null;
  prev: Navigation;
  next: Navigation;
}

interface OrigDate {
  not_before: string | null;
  not_after: string | null;
  range: string | null;
}

export interface Place {
  id: number;
  value: string;
  geonames_url?: string | null;
  jad_id?: string | null;
  lat?: string | null;
  long?: string | null;
}

// Published Edition interface
export interface PublishedEdition {
  id: number;
  name: string;
  jad_id: string;
  digi_url?: string;
}

// Date interface
export interface DateItem {
  id: number;
  value: string;
  range: string | null;
  not_before: number;
  not_after: number;
  century?: string[] | null;
}

// Genre interface
export interface Genre {
  id: number;
  value: string;
  color?: string;
}

export interface ReferenceWork {
  id?: number;
  jad_id: string;
  title: string;
  genre?: string;
  author: ReferenceAuthor[];
  author_certainty: boolean;
}

// Work interface
export interface Work {
  id: number;
  jad_id: string;
  title: string;
  author: Author[];
  author_certainty: boolean;
  date: DateItem[];
  date_certainty: boolean;
  genre: string | null;
  link_digital_editions?: string | null;
  edition: string;
}

export interface WorkFull extends Work {
  manuscripts: ShortRef[];
  name?: string;
  other_editions?: string | null;
  related__passages: RelPassage[];
  edition_link?: string | null;
  view_label?: string;
  institutional_context: any[];
  published_edition: ValueItem[];
  notes?: string | null;
  notes__author: string | null;
  prev: Navigation;
  next: Navigation;
}

interface RelPassage {
  id: number;
  jad_id: string;
  passage: string | null;
  position_in_work: string | null;
  liturgical_references: { value: string; date: string | null }[];
  text_paragraph: string | null;
  occurrence_found_in: string[];
  text_taken_from: string[];
  sort_position?: number;
}

// Value-only interface (used for multiple fields)
export interface ValueItem {
  id: number;
  value: string;
}

// Navigation interface
export interface Navigation {
  id: string;
  label: string;
}

export interface SourcePass {
  id: number;
  jad_id: string;
  title: string;
  author?: string;
  position_in_work?: string;
  passage: string;
}

export interface ReferencePassage {
  id?: number;
  jad_id: string;
  passage: string;
  position_in_work: string;
  work: ReferenceWork[];
  sort_position?: number;
  page?: string;
  author?: string;
}

// Passage interface
export interface Passage {
  id: number;
  jad_id: string;
  passage: string;
  bibliography: string | null;
  work: Work[];
  position_in_work: string;
  bible_comm: string[];
  commented_bible_lvl0: string[];
  commented_bible_lvl1: string[];
  pages: string | null;
  note: string | null;
  explicit_contemp_ref: string | null;
  biblical_references: Reference[];
  keywords: KeywordRef[];
  part_of_cluster: Ref[];
  authority_discourse?: number;
  liturgical_references: LiturgRef[];
  occurrence_found_in: ValueItem[];
  edition_link?: string | null;
  source_passage: SourcePass[];
  text_paragraph: string | null;
  mss_occurrences: Mss_occurrences[];
  view_label?: string;
  prev: Navigation;
  next: Navigation;
  status: string;
  text_taken_from: Ref[];
  image: string | null;
  biblical_ref_lvl0: string[];
  biblical_ref_lvl1: string[];
  transmission_graph: TransmissionGraph;
}

export type SlimPassage = Pick<
  Passage,
  "id" | "jad_id" | "work" | "position_in_work" | "text_paragraph"
>;
export interface Mss_occurrences {
  manuscript: string;
  jad_id: string;
  lib_place: Place[];
  position_in_ms: string;
  main_ms: boolean;
  facsimile_position: string;
  ms_locus: string;
}

export interface Ref {
  id: number;
  jad_id?: string;
  value: string;
  order?: string;
  description?: string;
}

export interface LiturgRef {
  id: number;
  jad_id: string;
  value: string;
  description: string | null;
  date: string;
}

export interface KeywordRef {
  label: string;
  subkeywords: { jad_id: string; label: string; description?: string }[];
}

export interface Cluster {
  id: number;
  name: string;
  jad_id: string;
  description: string;
  from: string;
  to: string;
  related_passages: [
    {
      id: number;
      jad_id: string;
      label: string;
      work: string;
      author: string;
      position_in_work: string;
      author_certainty: boolean;
    },
  ];
  prev: Navigation;
  next: Navigation;
}

interface ShortRef {
  id: number;
  jad_id: string;
  name: string;
}

export interface Keyword {
  id: number;
  jad_id: string;
  name: string;
  description: string;
  notes: string;
  passages: [
    {
      id: number;
      jad_id: string;
      passage: string;
      work: { id: number; title: string; jad_id: string };
      author: string;
      position_in_work: string;
      author_certainty: boolean;
    },
  ];
  part_of: string;
  prev: Navigation;
  next: Navigation;
}

export interface PassageForBiblRefs {
  jad_id: string;
  workTitle: string;
  date: { notBefore: number; notAfter: number }[];
  biblRefs: string[];
  genre: string;
  cluster: { value: string; dateFrom: string }[];
}

export interface PassageForBiblComm {
  jad_id: string;
  workTitle: string;
  bible_comm_lvl0: string;
  bible_comm_lvl1: string;
}
