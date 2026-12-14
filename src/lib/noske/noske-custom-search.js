// Custom NoSketch Engine Search Implementation
// Based on: https://raw.githubusercontent.com/acdh-oeaw/noske-ubi9/main/openapi/openapi.yaml
import { downloadCsv, downloadHtml } from "@/lib/noske/download-results";
import { withBasePath } from "@/lib/withBasePath";
import { fetchPassages } from "@/lib/noske/download-results";
import { filteredIds, resetFilters } from "@/stores/jad_store.ts";
import {
  allowedIds,
  noskeQuery,
  clearNoskeQuery,
} from "@/lib/search/search-state.ts";
let currentQuery = "";

// true if both lists hold the same ids (null = "no restriction")
function sameIds(a, b) {
  if (a === null || b === null) return a === b;
  if (a.length !== b.length) return false;
  const set = new Set(b);
  return a.every((id) => set.has(id));
}

class CustomNoskeSearch {
  constructor(config) {
    this.baseUrl = config.baseUrl;
    this.corpname = config.corpname;
    this.attrs = config.attrs || "word,lemma,pos,landingPageURI,orth,norm";
    this.refs = config.refs || "doc#";
    this.structs = config.structs || "doc,p";
    this.viewmode = config.viewmode || "sen";
    this.pagesize = config.pagesize || 20;
    this.searchType = config.searchType || "simple";
    this.searchInputId = config.searchInputId;
    this.searchButtonId = config.searchButtonId;
    this.searchTypeSelectId = config.searchTypeSelectId;
    this.resultsId = config.resultsId;
    this.statsId = config.statsId;
    this.paginationId = config.paginationId;
    this.currentPage = 1;
    this.currentResults = null;
    this.hasSearched = false;
    this.lastQuery = null;
    this.idToUri = null;
    this.facetFilteredIds = null; // null = the filters do not restrict anything
    this.rerunAfter = false;

    allowedIds.set([]); // no passages until the first NoSketch search, so all counts are 0
    this.unsubscribe = filteredIds.subscribe((ids) =>
      this.handleFacetChange(ids),
    );

    this.leaving = false;

    // 1. the user pressed "Reset text query" (the store was set to null)
    this.unsubscribeQuery = noskeQuery.subscribe((q) => {
      if (q !== null || this.leaving || !this.hasSearched) return;

      const onMyPage = document.getElementById(this.searchInputId) !== null;
      this.resetSearch(); // always forget our own state
      if (onMyPage) allowedIds.set([]); // reset allowedIds only on linguistic search page
    });

    // 2. the user navigates somewhere: keep the ids only for the dashboard
    this.onBeforeNavigate = (event) => {
      const clean = (p) => p.replace(/\/$/, "");
      if (clean(event.to.pathname) === clean(withBasePath("/tools/dashboard")))
        return;

      this.leaving = true; // so (1) does not set allowedIds back to []
      this.resetSearch();
      clearNoskeQuery();
      filteredIds.set(new Set()); // or your store's initial value
      this.leaving = false;
    };
    document.addEventListener(
      "astro:before-preparation",
      this.onBeforeNavigate,
    );

    this.init();
  }

  resetSearch() {
    this.lastQuery = null;
    this.idToUri = null;
    this.facetFilteredIds = null;
    this.rerunAfter = false;
    this.hasSearched = false;
    this.currentResults = null;

    for (const id of [this.resultsId, this.statsId, this.paginationId]) {
      const el = document.getElementById(id);
      if (el) el.innerHTML = "";
    }
    const input = document.getElementById(this.searchInputId);
    if (input) input.value = "";
  }

  init() {
    const searchButton = document.getElementById(this.searchButtonId);
    const searchInput = document.getElementById(this.searchInputId);
    const searchTypeSelect = document.getElementById(this.searchTypeSelectId);
    if (searchButton) {
      searchButton.addEventListener("click", () => this.executeSearch());
    }
    if (searchInput) {
      searchInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") this.executeSearch();
      });
    }
    if (searchTypeSelect) {
      searchTypeSelect.addEventListener("change", (e) => {
        this.searchType = e.target.value;
        console.log(`Search type changed to: ${this.searchType}`);
      });
    }
  }

  async executeSearch(page = 1) {
    if (this.isSearching) return;
    this.isSearching = true;

    try {
      const searchInput = document.getElementById(this.searchInputId);
      const query = searchInput ? searchInput.value : "";

      if (!query) {
        this.showSearchError("Please enter a search query.");
        if (searchInput) searchInput.focus();
        return;
      }

      if (
        (this.searchType === "simple" || this.searchType === "lemma") &&
        query.includes(" ")
      ) {
        this.showSearchError(
          `For search mode "${this.searchType}" enter a single word. For more guidance read the 'How to use the linguistic search' section.`,
        );
        if (searchInput) searchInput.focus();
        return;
      }

      // A new query OR a new search type means a new set of allowed passages
      const queryKey = `${this.searchType}::${query}`;
      const isNewQuery = queryKey !== this.lastQuery;
      if (isNewQuery) {
        this.lastQuery = queryKey;
        this.facetFilteredIds = null;
        resetFilters(); // clear the filters left over from the previous search
      }

      this.hasSearched = true;
      this.currentPage = page;
      this.clearSearchError();
      this.showLoading();

      let allowed;
      if (isNewQuery) {
        allowed = await this.searchIds(query);
        if (this.lastQuery !== queryKey) return; // if user cancel/reset inzwischen
        allowedIds.set(allowed); // tells Typesense: only count within these passages
        noskeQuery.set({ type: this.searchType, query }); // writes the query in store for current filters to read
      } else {
        allowed = [...this.idToUri.keys()]; // same query, nothing to ask again
      }

      // The filters exclude every passage: no need to ask NoSketch
      if (this.facetFilteredIds && this.facetFilteredIds.length === 0) {
        this.showNoResults();
        return;
      }

      try {
        const { data } = await this.search(query, page);
        if (this.lastQuery !== queryKey) return; // if user cancel/reset inzwischen
        this.currentResults = data;
        await this.displayResults(data);
        this.displayStats(data, allowed);
        this.displayPagination(data);
      } catch (error) {
        console.error("Search error:", error);
        this.showError(error.message);
      }
    } finally {
      this.isSearching = false;
      // a filter changed while we were searching: search again
      if (this.rerunAfter) {
        this.rerunAfter = false;
        this.executeSearch(1);
      }
    }
  }

  //separate quetry to get ids using fcrit
  async searchIds(query) {
    const queryParam = this.buildQueryParam(query);
    const params = new URLSearchParams({
      corpname: this.corpname,
      q: queryParam,
      fcrit: "chapter.uri 0",
      flimit: "0",
      fmaxitems: "100000",
      format: "json",
    });

    const url = `${this.baseUrl}/bonito/run.cgi/freqs?${params}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

    const data = await response.json();
    const items = data.Blocks?.[0]?.Items ?? [];
    // need a Map, there might be several hits /items from one passage
    const idToUri = new Map(); // jad_id -> the exact original chapter.uri
    for (const item of items) {
      const fullUri = item.Word?.[0]?.n ?? "";
      const jad_id = fullUri.split("passages/")[1]?.replace(".html", ""); //jad_id for typsense
      if (!jad_id) {
        console.warn("Unexpected chapter.uri format:", fullUri);
        continue;
      }
      idToUri.set(jad_id, fullUri); // keep full uri for noske to send back
    }

    this.idToUri = idToUri; // store on the instance so buildDisplayQueryParam can use it later
    return [...idToUri.keys()]; // return plain ids, for Typesense
  }

  async search(query, page = 1) {
    let queryParam = this.buildDisplayQueryParam(query); // to get any facets from typsense
    //console.log("query params (incl typsense):", queryParam);
    const body = new URLSearchParams({
      corpname: this.corpname,
      q: queryParam,
      attrs: this.attrs,
      refs: this.refs,
      structs: this.structs,
      viewmode: this.viewmode,
      pagesize: this.pagesize,
      fromp: page,
      format: "json",
      asyn: 0,
    });

    const url = `${this.baseUrl}/bonito/run.cgi/concordance`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    let data;
    try {
      data = await response.json();
    } catch (e) {
      throw new Error("Invalid JSON received from NoSketch Engine");
    }

    //console.log("Noske response:", data);

    return {
      data,
    };
  }
  // function to display the results
  // text kwic left rigth from noske
  // metadata from mini passage.json stored in public
  async displayResults(data) {
    const resultsContainer = document.getElementById(this.resultsId);
    if (!resultsContainer) return;

    if (!data.Lines || data.Lines.length === 0) {
      resultsContainer.innerHTML = "<p>No results found.</p>";
      return;
    }
    const urlDashboard = withBasePath("/tools/dashboard");
    let html = '<div class="search-results">';
    html += `
      <div class="grid md:flex justify-end md:gap-3 gap-1 md:py-3 py-1">
      <a class="py-2 px-4 font-semibold bg-brand-600 hover:bg-brand-500 text-brand-50 rounded-md" 
         href="${urlDashboard}">
          See results in dashboard
        </a>
        <button class="py-2 px-4 font-semibold bg-brand-600 hover:bg-brand-500 text-brand-50 rounded-md" 
          id="download-csv">
          Download results as CSV
        </button>
        <button class="py-2 px-4 font-semibold bg-brand-600 hover:bg-brand-500 text-brand-50 rounded-md" 
          id="download-html">
          Download results as HTML
        </button>
      </div>
      `;

    const results = [];
    currentQuery = data.q || "";
    data.Lines.forEach((line, index) => {
      const leftText = this.buildText(line.Left);
      const kwicText = this.buildText(line.Kwic);
      const rightText = this.buildText(line.Right);
      //console.log(line.Refs);
      // Extract jad_id from landingPageURI
      const chapterUri = line.Refs.find((ref) =>
        ref.startsWith("chapter.uri="),
      );

      const jad_id =
        chapterUri?.split("passages/")[1]?.replace(".html", "") ?? "#";
      results.push({ jad_id, leftText, kwicText, rightText });
      html += `
        <div class="result-item space-y-2">
          <div class="ts-jad_id " data-id="${jad_id}"></div>       
          <div class="result-text">
            ${leftText ? `<span class="left-context">${leftText}</span>` : ""}
            <span class="kwic">${kwicText}</span>
            ${rightText ? `<span class="right-context">${rightText}</span>` : ""}
          </div> 
          <div class="ts-details text-sm" data-id="${jad_id}"></div>       
        </div>
      `;
    });
    //noske brings only the text; the metadata we fetch from public matching the jad_id
    const passages = await fetchPassages(results);
    const passageMap = new Map(passages.map((p) => [p.jad_id, p]));

    html += "</div>";
    resultsContainer.innerHTML = html;

    resultsContainer.querySelectorAll(".ts-jad_id").forEach((div) => {
      const jad_id = div.getAttribute("data-id");
      const passage = passageMap.get(jad_id);

      if (!passage) return;

      const url = withBasePath(`/data/passages/${passage.jad_id}`);

      div.insertAdjacentHTML(
        "afterbegin",
        ` 
         <h3 class="font-semibold text-base md:text-lg text-brand-800">
          <a href="${url}" class="underline">
            (#${passage.id}) 
          </a>
        </h3>`,
      );
    });

    resultsContainer.querySelectorAll(".ts-details").forEach((div) => {
      const jad_id = div.getAttribute("data-id");

      const passage = passageMap.get(jad_id);

      if (!passage) return;

      const url = withBasePath(`/data/passages/${passage.jad_id}`);
      const title = passage.work[0].title ?? "";
      const position = ` (${passage.position_in_work})` ?? "";
      div.insertAdjacentHTML(
        "beforeend",
        ` 
       
      <div class="md:flex justify-between gap-1 space-y-1">
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 ">
          <dt class="font-semibold">Title:</dt>
          <dd>${title}${position}</dd>

          <dt class="font-semibold">Author:</dt>
          <dd>${passage.work?.[0]?.author ?? ""}</dd>    
         
        </dl>
        
        <div class="flex items-end">
        <a
        class="button-custom"
        href="${url}"
        >
        View Passage
        </a>
        </div>
      </div>
      <details class="pt-2">
      <summary class="cursor-pointer list-none"><span class="button-custom">See original spelling</span></summary>
      <div class="p-3 text-sm text-brand-800">${passage.text_paragraph}</div>
      </details>
    `,
      );
    });
    resultsContainer
      .querySelector("#download-csv")
      ?.addEventListener("click", () => {
        downloadCsv(results).catch(console.error);
      });
    resultsContainer
      .querySelector("#download-html")
      ?.addEventListener("click", () => {
        downloadHtml(results, currentQuery).catch(console.error);
      });
  }

  //on typsense facets change collect filtered ids
  // run a new noske search
  async handleFacetChange(idsSet) {
    if (!document.getElementById(this.searchInputId)) return; // not on linguistic search page
    if (!this.hasSearched || !this.idToUri) return;

    // all allowed passages match = the filters restrict nothing
    const next = idsSet.size >= this.idToUri.size ? null : [...idsSet];
    if (sameIds(next, this.facetFilteredIds)) return; // e.g. caused by a new query, not by a filter

    this.facetFilteredIds = next;

    if (this.isSearching) {
      this.rerunAfter = true;
      return;
    }
    await this.executeSearch(1); // new filter = back to page 1
  }

  showNoResults() {
    const results = document.getElementById(this.resultsId);
    if (results) results.innerHTML = "<p>No results found.</p>";
    const stats = document.getElementById(this.statsId);
    if (stats) stats.innerHTML = "";
    const pagination = document.getElementById(this.paginationId);
    if (pagination) pagination.innerHTML = "";
  }

  //for noske need params
  buildQueryParam(query) {
    switch (this.searchType) {
      case "cql":
        return query.startsWith("q") ? query : `q${query}`;
      case "lemma":
        return `q[lemma="${query}"]`;
      case "phrase": {
        const words = query.trim().split(/\s+/);
        return `q${words.map((w) => `[word="${w}"]`).join("")}`;
      }
      // case "word":
      case "simple":
      default:
        return `q[word="${query}"]`;
    }
  }

  buildDisplayQueryParam(query) {
    // used ONLY for the results display
    // call (this.search), adds facet restriction to base params
    let base = this.buildQueryParam(query);
    if (this.facetFilteredIds?.length) {
      const uris = this.facetFilteredIds
        .map((id) => this.idToUri?.get(id))
        .join("|");
      base += ` within <chapter uri="${uris}"/>`;
      const missing = this.facetFilteredIds.filter(
        (id) => !this.idToUri?.has(id),
      );
      if (missing.length) console.warn("No URI found for these ids:", missing);
    }
    return base;
  }

  buildText(tokenArray) {
    if (!Array.isArray(tokenArray)) return "";

    return tokenArray
      .map((token) => token?.str)
      .filter(
        (str) => typeof str === "string" && str.trim() !== "" && str !== "null",
      )
      .join(" ");
  }

  displayStats(data, allowed) {
    const statsContainer = document.getElementById(this.statsId);
    if (!statsContainer) return;
    const totalHits = data.fullsize || 0;
    const displayedHits = data.Lines ? data.Lines.length : 0;
    const uniquePassages = (this.facetFilteredIds ?? allowed).length;
    statsContainer.innerHTML = `
      <div class="stats">
        <span>Showing <strong>${displayedHits}</strong> out of <strong>${totalHits}</strong> results (${uniquePassages} unique passages)</span>
      </div>
    `;
  }

  displayPagination(data) {
    const paginationContainer = document.getElementById(this.paginationId);
    if (!paginationContainer) return;
    const totalHits = data.fullsize || 0;
    const totalPages = Math.ceil(totalHits / this.pagesize);
    if (totalPages <= 1) {
      paginationContainer.innerHTML = "";
      return;
    }
    let html = '<div class="pagination">';
    if (this.currentPage > 1) {
      html += `<button class="page-btn" data-page="${
        this.currentPage - 1
      }">❮ Previous</button>`;
    }
    html += `<span class="page-info">Page ${this.currentPage} of ${totalPages}</span>`;
    if (this.currentPage < totalPages) {
      html += `<button class="page-btn" data-page="${
        this.currentPage + 1
      }">Next ❯</button>`;
    }
    html += "</div>";
    paginationContainer.innerHTML = html;
    paginationContainer.querySelectorAll(".page-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const page = parseInt(e.target.dataset.page);
        this.executeSearch(page);
      });
    });
  }

  showLoading() {
    const resultsContainer = document.getElementById(this.resultsId);
    if (resultsContainer) {
      resultsContainer.innerHTML = `<div class="flex items-center justify-center gap-2 ">
        <span class="text-brand-650">Loading ... </span>
        <span class="loader"></span>
      </div>`;
    }
  }

  showError(message) {
    const resultsContainer = document.getElementById(this.resultsId);
    if (resultsContainer) {
      resultsContainer.innerHTML = `<p class="error">Error: ${message}</p>`;
    }
  }
  // to show warning if user searches incorrectly
  showSearchError(message) {
    const errorEl = document.getElementById("searchError");
    if (!errorEl) return;
    errorEl.textContent = message;
    errorEl.hidden = false;
  }

  clearSearchError() {
    const errorEl = document.getElementById("searchError");
    if (errorEl) errorEl.hidden = true;
  }
}

export default CustomNoskeSearch;
