<script lang="ts">
import { onMount } from "svelte";
import * as echarts from "echarts";
import passages from "@/content/data/passagesForGraphs.json";
import clusters from "@/content/row/cluster.json";
import { filteredIds } from "@/stores/jad_store.ts";

import { withBasePath } from "@/lib/withBasePath";
import { getHeatMapOption } from "@/components/visualisations/helpers.ts";

let container: HTMLDivElement;
let chart: echarts.ECharts | null = null;

// final structured data for chart
let heatmapData: {references: string[], items: string[], values: [number, number, number][]} = {
  references:[],
  items: [],
  values: []
};
let mode = "absolute";
let passageCount = 0

// get list of clusters order chronologically using the from
const clusterList = Object.values(clusters).sort((a, b) => Number(a.from) - Number(b.from))

// computed once: Marx wants only keywords with min 10 occurrences
const allowedKeywords = (() => {
  const counts = new Map<string, number>();

  passages.forEach(p => {
    p.keywords.forEach(k => {
      counts.set(k, (counts.get(k) ?? 0) + 1);
    });
  });

  return Array.from(counts.entries())
    .filter(([_, count]) => count >= 10)
    .map(([keyword]) => keyword)
    .sort();
})();

//prepare data from reactive passages-graph
$: {
  const passagesJson =
    $filteredIds && $filteredIds.size > 0
      ? passages.filter(p => $filteredIds.has(p.jad_id))
      : passages;
passageCount = passagesJson.length
  const clusterSet = new Set<string>(); // Sets to store all the cenutire and keywords
  const keywordSet = new Set<string>();
  const passagesPerCentury = new Map<string, number>(); // Map to store the total passages per cluster for relative frequency calculation

  passagesJson.forEach((p) => { //iterate over passages to fill the Sets
    const clusters = Array.isArray(p.cluster) ? p.cluster : [];
    clusters.forEach(c => {
      clusterSet.add(c);
      passagesPerCentury.set(c, (passagesPerCentury.get(c) ?? 0) + 1);
    });
    p.keywords.length > 0 ?
    p.keywords.forEach(k => keywordSet.add(k)) : "";
  });

  const heatmap = new Map<string, Map<string, {absolute: number, relative:number}>>();
// e.g. 12 {keyword22, {absolute: 0, relative:0}} initially all keywords in all cenutries are have value 0
  clusterSet.forEach(c => {
    heatmap.set(c, new Map());
    keywordSet.forEach(k => {
      heatmap.get(c)?.set(k, {absolute: 0, relative: 0});
    });
  });
// now get the actual number by looping over passages
  passagesJson.forEach((p) => {
    const clusters = Array.isArray(p.cluster) ? p.cluster : [];

    clusters.forEach(c => {
      p.keywords.forEach(k => {
         if (!allowedKeywords.includes(k)) return; //take only keywords with min 10 occurences
        const current = heatmap.get(c)?.get(k) ?? {absolute: 0, relative: 0};
        heatmap.get(c)?.set(k, {absolute: current.absolute + 1, relative: current.relative});
      });
    });
  });
  // get the relative frequency by dividing the absolute count by the total passages in that cluster
  heatmap.forEach((keywordMap, cluster) => {
    const totalPassages = passagesPerCentury.get(cluster) ?? 1; // avoid division by zero
    keywordMap.forEach((value, keyword) => {
      heatmap.get(cluster)?.set(keyword, {
        absolute: value.absolute,
        relative: ( value.absolute / totalPassages) * 100 // relative frequency as percentage
      });
    });
  });
// convert Set to array use the ordered row clusters (clusterList)
const orderedClusters = clusterList.filter(c => clusterSet.has(c.name))
  const clustersArray = orderedClusters.map(c => c.name);
const keywordsArray = allowedKeywords

  const values: [number, number, number][] = []; // value has [X coordinates, Y coordinates, value to display]

  clustersArray.forEach((c, xIndex) => {
    keywordsArray.forEach((k, yIndex) => {
      const relative = heatmap.get(c)?.get(k)?.relative ?? 0; // calculated as percent from all passages per clusters
      const absolute = heatmap.get(c)?.get(k)?.absolute ?? 0; // absolute number of passages
      // read mode set by button
      if (mode === "relative") {
      values.push([yIndex, xIndex, parseFloat(relative.toFixed(0))]);}
      else {
        values.push([yIndex, xIndex, absolute]);
      }
    })
  });

  heatmapData = {
    references: clustersArray,
    items: keywordsArray,
    values
  };
}

//initialise heatmap
onMount(() => {
  chart = echarts.init(container);


  chart.on("click", handleClick);
  // Re-fit the chart whenever the container's size changes
  // (aside toggled, window resized, layout shifted...)
  let frame: number;
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => chart?.resize());
  });
  observer.observe(container);

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    chart?.dispose();
  };
});

// get updates 

$: if (chart) {
  chart.setOption(getHeatMapOption(heatmapData, "keywords", passageCount), true);
}

function handleClick(params: any) {
  if (!params.value) return;

  const [keywordIndex, clusterIndex] = params.value;

  const keyword = heatmapData.items[keywordIndex];
  const cluster = heatmapData.references[clusterIndex];

  if (!keyword || !cluster) return;

 const uriparams = new URLSearchParams();
uriparams.set("JAD-temp[refinementList][keywords][0]", keyword);
uriparams.set("JAD-temp[refinementList][cluster][0]", cluster);

window.location.href = withBasePath(`/advanced-search?${uriparams.toString()}`);
};
const modes = [
  { value: "absolute", label: "Absolute numbers", hint: "Number of passages per keyword." },
  { value: "relative", label: "% per cluster", hint: "Percentage of passages per cluster." }
];
</script>

<div class="bg-white border rounded-md shadow-sm w-full min-w-0 overflow-hidden">
  <!-- Buttons live OUTSIDE the scroller, so they stay visible while the heatmap scrolls -->
  <div class="flex justify-end p-2" role="group" aria-label="Counting mode">
    {#each modes as m}
      <button
        type="button"
        on:click={() => (mode = m.value)}
        aria-pressed={mode === m.value}
        title={m.hint}
        class="px-3 py-1 font-semibold first:rounded-l-md last:rounded-r-md shadow-sm
          {mode === m.value
            ? 'bg-brand-700 text-white'
            : 'bg-brand-600/60 text-white hover:bg-brand-500'}"
      >
        {m.label}
      </button>
    {/each}
  </div>

  <!-- 1. Scroll viewport: as wide as the page, scrolls sideways when content is wider -->
  <div class="overflow-x-auto overflow-y-hidden">
    <!-- 2. Inner box: never narrower than 1600px, and the positioning reference for the heatmap -->
    <div class="relative min-w-[1600px] h-225">
      <!-- 3. Heatmap fills the inner box -->
      <div bind:this={container} class="absolute inset-0"></div>
    </div>
  </div>
</div>