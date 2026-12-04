// ECharts option builders shared by all three levels of the scatter chart.
import {
  MINOR_COLOR,
  type HeatmapPoint,
  type Level,
  type StaticData,
} from "./plot-data.ts";

export type Mode = "date" | "cluster";

const makeSeries = (name: string, color: string, data: HeatmapPoint[]) => ({
  name,
  type: "scatter",
  cursor: "pointer",
  data,
  itemStyle: { color, opacity: 0.8 },
  symbolSize: (_v: unknown, params: any) => 8 + params.data.count * 4,
});

// the line in the tooltip that differs between the two modes
export const EXTRA_LINE: Record<Mode, (d: HeatmapPoint) => string> = {
  date: (d) => `Date: ${d.notBefore}–${d.notAfter}`,
  cluster: (d) => `Cluster: ${d.cluster}`,
};

export function makeYAxis(mode: Mode, s: StaticData) {
  if (mode === "date") {
    return {
      type: "value",
      name: "Year",
      interval: 100,
      min: s.yMin,
      max: s.yMax,
      axisLabel: { formatter: (v: number) => String(v) }, // 1500 not 1,500
    };
  }
  return {
    type: "category",
    name: "Cluster",
    data: s.clusters,
    axisLabel: { interval: 0 }, // show EVERY label
    axisTick: { interval: 0 },
    splitLine: { show: true, interval: 0 },
  };
}

function makeXAxis(level: Level, points: HeatmapPoint[], books: string[]) {
  // book level: the x values are names -> category axis
  if (level === "book") {
    return {
      type: "category",
      name: "Book",
      data: books,
      axisLabel: { interval: 0, rotate: 60 },
    };
  }
  // chapter / verse level: the x values are numbers
  const xs = points.map((p) => p.value[0] as number);
  return {
    type: "value",
    name: level === "chapter" ? "Chapter" : "Verse",
    interval: 1,
    min: xs.length ? Math.floor(Math.min(...xs)) - 1 : 0,
    max: xs.length ? Math.ceil(Math.max(...xs)) : 1,
    axisLabel: { formatter: (v: number) => String(Math.round(v)) },
  };
}

export function makeOption(
  points: HeatmapPoint[],
  s: StaticData,
  opts: { level: Level; mode: Mode; title: string; subtitle: string },
) {
  // genre counts depend on the points, so they live HERE
  const genreCounts = new Map<string, number>();
  for (const pt of points) {
    const key = s.colorByGenre.has(pt.genre) ? pt.genre : "Other";
    genreCounts.set(key, (genreCounts.get(key) ?? 0) + 1);
  }
  const visibleGenres = s.genreList.filter((g) => genreCounts.has(g));
  const hasOther = genreCounts.has("Other");
  const extraLine = EXTRA_LINE[opts.mode];

  return {
    title: {
      top: 0,
      left: "center",
      text: opts.title,
      subtext: opts.subtitle,
      textStyle: { fontSize: 20, color: "#581908" },
      subtextStyle: { fontSize: 17, color: "#581908" },
    },
    tooltip: {
      formatter: (params: any) => {
        const d: HeatmapPoint = params.data;
        return `<strong>(#${d.jad_id.split("__")[1]}) ${d.title}</strong>
          <br/>Bible citation: ${d.label}
          <br/>Number of citations: ${d.count}
          <br/>${extraLine(d)}
          <br/>Genre: ${d.genre === "minorGenre" ? "Other" : d.genre}`;
      },
    },
    legend: {
      type: "scroll",
      bottom: 10,
      data: [...visibleGenres, ...(hasOther ? ["Other"] : [])],
      formatter: (name: string) => `${name} (${genreCounts.get(name) ?? 0})`,
    },
    xAxis: makeXAxis(opts.level, points, s.books),
    yAxis: makeYAxis(opts.mode, s),
    grid: { left: 60, right: 60, top: 70, bottom: 80 },
    toolbox: {
      show: true,
      orient: "vertical",
      right: 30,
      top: 10,
      itemSize: 20,
      itemGap: 20,
      feature: {
        saveAsImage: {
          show: true,
          title: "Download as PNG",
          type: "png",
          pixelRatio: 2,
          backgroundColor: "#fff",
        },
      },
    },
    series: [
      ...visibleGenres.map((g) =>
        makeSeries(
          g,
          s.colorByGenre.get(g)!,
          points.filter((pt) => pt.genre === g),
        ),
      ),
      ...(hasOther
        ? [
            makeSeries(
              "Other",
              MINOR_COLOR,
              points.filter((pt) => !s.colorByGenre.has(pt.genre)),
            ),
          ]
        : []),
    ],
    dataZoom: [
      { type: "inside", xAxisIndex: 0, filterMode: "none", minValueSpan: 5 },
      { type: "inside", yAxisIndex: 0, filterMode: "none" },
    ],
  };
}
