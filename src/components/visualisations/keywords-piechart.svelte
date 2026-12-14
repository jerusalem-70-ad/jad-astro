
<script lang="ts">
import { onMount } from "svelte";
  import * as echarts from "echarts";
  import { withBasePath } from "@/lib/withBasePath";
import passages from "@/content/data/passagesForGraphs.json";
import { filteredIds } from "@/stores/jad_store.ts";
import GraphTitle from "@/components/visualisations/graph-title.svelte"
import GraphContainer from "@/components/visualisations/graph-container.svelte";

import {getPieChartOption} from "@/components/visualisations/helpers.ts"
 export let mode: "card" | "featured" = "featured";

let container: HTMLDivElement; 
let chart: echarts.ECharts | null = null;
let pieData: { name: string; value: number }[] = [];
let passageCount = 0

// prepare keywords Map from all passages
const keywordCounts = new Map();

passages.forEach((p) => {
  p.keywords.forEach((k) => {
    const current = keywordCounts.get(k) ?? 0;
    keywordCounts.set(k, current + 1);
  });
});
// filter out keywords with less than 10 (A. Marx wish)

const filteredKeywordCounts = new Map(
  [...keywordCounts].filter(([key, count]) => count >= 10)
);
//prepare data reactively using sorted filteredIds
$: {
  const passagesJson =
  $filteredIds && $filteredIds.size > 0
  ? passages.filter(p => $filteredIds.has(p.jad_id))
  : passages;
  passageCount = passagesJson.length
  
  const counts = new Map<string, number>();

  passagesJson.forEach((p) => {
    const keywords = p.keywords || [];
    if (!keywords.length) return;
    keywords.forEach(k => {
      if(filteredKeywordCounts.has(k)){
      counts.set(k, (counts.get(k) || 0) + 1);}
    }
  )});

  pieData = Array.from(counts, ([name, value]) => ({
    name,
    value
  })).sort((a, b) => a.name.localeCompare(b.name));
}


onMount(() => {
  const observer = new ResizeObserver(() => {
      // Container still hidden: do nothing
      if (container.clientWidth === 0 || container.clientHeight === 0) return;

      if (!chart) {
        chart = echarts.init(container);
        chart.setOption(getPieChartOption([], "keywords", 0, mode));
          // clickable pies only as feature
        
            if (mode === "featured") {
              chart.on("click", (params: any) => {
                // Skip navigation on touch devices
                if (window.matchMedia("(hover: none)").matches) return;

                if (params.data) {
                  window.location.href = withBasePath(
                  `/advanced-search?JAD-temp[refinementList][keywords][0]=${params.data.name}`

                  );
                }
              });
          }
        }
      else {
        chart.resize();
        }
    });

    observer.observe(container);

    return () => {
      observer.disconnect();
      chart?.dispose();
    };
  });

$: if (chart) {
  chart.setOption(getPieChartOption(pieData, "keywords", passageCount, mode));
}



</script>
<GraphContainer {mode}>

    <GraphTitle {mode} title="Keywords" 
    what = "This pie chart visualizes the 
    distribution of keywords across all recorded passages 
            in the database."
    how="Make a filtered selection of passages to see the discribution of keywords associated to them. 
    Select a segment to see the advanced search results. NB: passages have usually multiple keywords, 
    so filtering for keywords e.g. 'Martyrdom' AND 'Crusading' will show also other keywords attached to 
    the filtered passages."
    />
      
      <div bind:this={container} class={mode === "featured" ? "w-full h-96 md:h-225": "hidden lg:block h-40 w-full"}></div>

</GraphContainer>