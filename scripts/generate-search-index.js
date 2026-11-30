import { log } from "@acdh-oeaw/lib";
// import { getData } from "./api-client.js";
import { createTypesenseAdminClient } from "../scripts/create-typesense-admin-client.js";
import { collectionName } from "../config/search.config.js";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const loadJSON = (file) =>
  JSON.parse(
    readFileSync(join(__dirname, "../src/content/data", file), "utf8"),
  );

const data = Object.values(loadJSON("passages.json"));

// function to normalize text spelling
const normalizeText = (text) => {
  return text
    .toLowerCase()
    .replace(/ae/g, "e")
    .replace(/oe/g, "e")
    .replace(/j/g, "i")
    .replace(/y/g, "i")
    .replace(/v/g, "u")
    .replace(/(?<=[aeiouy])u(?=[aeiouy])/g, "v") // replace u-> v surrounded by vowels
    .replace(/\bu(?=[aeiou])/g, "v") // restore consonantal v at word start
    .replace(/\u00A0/g, " ") // replace non-breaking space
    .replace(/\s+/g, " ") // collapse all whitespace
    .trim(); // remove leading/trailing whitespace
};

async function generate() {
  // instantiate typesense client using helpers function
  const client = createTypesenseAdminClient();

  // create synonyms Sets (Multi-way synonyms)

  const synonymSet = {
    items: [
      {
        id: "jerusalem-synonyms",
        synonyms: ["jerusalem", "ierusalem", "hierusalem"],
      },
      {
        id: "vesp-synonyms",
        synonyms: ["vaspasian", "vespasian"],
      },
      {
        id: "titus-synonyms",
        synonyms: ["titus", "tytus"],
      },
      {
        id: "iudeai-synonyms",
        synonyms: ["iudeai", "judaei", "iudaei", "iudei"],
      },
      {
        id: "josephus-synonyms",
        synonyms: ["josephus", "iosephus", "josefus", "iosefus"],
      },
      {
        id: "egypt-synonyms",
        synonyms: ["egipto", "egypto", "aegipto", "aegypto"],
      },
      {
        id: "chaldei-synonyms",
        synonyms: ["chaldei", "caldei"],
      },
      {
        id: "helios-synonyms",
        synonyms: ["helius", "elius"],
      },
      {
        id: "hadrianus-synonyms",
        synonyms: ["hadrianus", "adrianus"],
      },
    ],
  };

  await client.synonymSets("JAD-synonyms").upsert(synonymSet);

  log.success("Created synonyms");

  // check if the collection exist if so delete and write anew

  try {
    // Check if the collection exists
    const collections = await client.collections().retrieve();
    const collectionExists = collections.some(
      (collection) => collection.name === collectionName,
    );

    if (collectionExists) {
      // If the collection exists, delete it
      await client.collections(collectionName).delete();
      log.success(`Deleted the existing collection: ${collectionName}`);
    }
  } catch (error) {
    log.error("Error while checking or deleting collection:\n", String(error));
  }

  // create collection
  const schema = {
    name: collectionName,
    enable_nested_fields: true,
    fields: [
      { name: "id", type: "string", sort: true, facet: true },
      { name: "sort_id", type: "int32", sort: true },
      { name: "rec_id", type: "string", sort: true, facet: true },
      { name: "title", type: "string", sort: true, facet: true },
      { name: "title_work", type: "string", sort: true, facet: true },
      { name: "author", type: "string", sort: true, facet: true },
      { name: "full_text", type: "string", sort: true },
      { name: "search_text", type: "string", sort: true },
      { name: "manuscripts", type: "string[]", facet: true, optional: true },
      {
        name: "work",
        type: "object[]",
        facet: true,
        optional: true,
      },

      {
        name: "position_in_work",
        type: "string",
        sort: false,
        optional: true,
      },
      {
        name: "author_search",
        type: "string[]",
        facet: true,
        optional: true,
      },

      {
        name: "liturgical_references",
        type: "string[]",
        facet: true,
        optional: true,
      },
      {
        name: "biblical_ref_lvl0",
        type: "string[]",
        facet: true,
        optional: true,
      },
      {
        name: "biblical_ref_lvl1",
        type: "string[]",
        facet: true,
        optional: true,
      },
      {
        name: "comm_bible_lvl0",
        type: "string[]",
        facet: true,
        optional: true,
      },
      {
        name: "comm_bible_lvl1",
        type: "string[]",
        facet: true,
        optional: true,
      },

      { name: "cluster", type: "string[]", facet: true, optional: true },
      { name: "keywords", type: "string[]", facet: true, optional: true },
      { name: "status", type: "string[]", facet: true, optional: true },
      // get dates as separate numbers for filtering 'from -to' in the frontend
      { name: "work_date_not_before", type: "int32", facet: true, sort: true },
      { name: "work_date_not_after", type: "int32", facet: true, sort: true },
      { name: "connectedness", type: "int32", facet: true, sort: true },
    ],
    metadata: {
      owners: ["Ivana Dobcheva"],
      description: "index for the JAD project, indexing all passages",
      service_ids: [23082],
    },
    token_separators: ["-"],
    default_sorting_field: "sort_id",
    synonym_sets: ["JAD-synonyms"], //link collection to synonyms sets
  };

  await client.collections().create(schema);
  log.success("Created new collection");

  // transform data so it conforms to the typesense collection shape
  //helpers function to get author names normalized for facet search
  function extractAuthors(value) {
    if (!Array.isArray(value.work)) return [];
    return value.work.flatMap((work) => {
      if (!Array.isArray(work.author)) return [];
      return work.author.map((a) => a.name || "").filter(Boolean);
    });
  }

  function normalizeAuthor(name) {
    return name.toLowerCase().replace(/-/g, " "); // normalize names with '-' for searching
  }

  const records = [];
  Object.values(data)
    .filter((value) => value.passage !== "")
    .forEach((value) => {
      const workDate = value.work?.[0]?.date?.[0] || {};
      const authors = extractAuthors(value);
      const item = {
        sort_id: value.id,
        id: value.jad_id,
        rec_id: value.jad_id.split("__")[1],
        title: value.passage,
        title_work: value.work[0].title,
        full_text: `${value.passage} ${value.text_paragraph}`,
        search_text: `${normalizeText(value.passage ?? "")} ${normalizeText(
          value.text_paragraph ?? "",
        )}`,
        manuscripts: value.mss_occurrences.map((mss) => mss.manuscript) || [],
        work: value.work || [],
        position_in_work: value.position_in_work || "",
        // normalized values for filtering
        author_search: authors.map((name) => normalizeAuthor(name)),
        author: authors.map((name) => normalizeAuthor(name)).join(","),
        cluster: value.part_of_cluster.map((c) => c.value) || [],
        liturgical_references:
          value.liturgical_references.map((ref) => ref.value) || [],
        biblical_ref_lvl0: value.biblical_ref_lvl0 || [],
        biblical_ref_lvl1: value.biblical_ref_lvl1 || [],
        comm_bible_lvl1: value.commented_bible_lvl1,
        comm_bible_lvl0: value.commented_bible_lvl0,
        keywords:
          value.keywords.flatMap((k) => k.subkeywords.map((sk) => sk.label)) ||
          [],
        status: [value.status],
        work_date_not_before: workDate.not_before || 70,
        work_date_not_after: workDate.not_after || 1600,
        connectedness: value.transmission_graph?.graph?.nodes?.length - 1 || 0,
      };

      records.push(item);
    });
  // - import data into typesense collection

  await client.collections(collectionName).documents().import(records);
  log.success("All imported");
}

generate()
  .then(() => {
    log.success("All good.");
  })
  .catch((error) => {
    log.error("Oh no!\n", String(error));
    process.exitCode = 1;
  });
