<script lang="ts">
  import NavLink from "@/components/nav-link.svelte";
// card used in text-comparisons - but in two places hence
  // it accepts two JSON shapes:
  //  - full passages.json: author is [{ name: "..." }] - for the text-comparisons astro
  //  - slim per-passage JSON: author is "..." for the reactive svelte pulling extra data from 
  // slimmer public/data/passages.json
  
  interface CardWork {
    title: string;
    author?: string | { name: string }[];
  }

 interface CardPassage {
  id: number;
  jad_id: string | number;
  work?: CardWork[];
  position_in_work?: string | null;
  text_paragraph?: string | null;
}

  interface Props {
    passage: CardPassage;
    type?: "main" | "source" | "derivative" | "selected";
  }

  let { passage, type = "main" }: Props = $props();

  const workTitle = $derived(passage.work?.[0]?.title || "N/A");

  // normalize both shapes into one plain string
  const authorName = $derived.by(() => {
    const author = passage.work?.[0]?.author;
    return typeof author === "string" ? author : author?.[0]?.name;
  });

  const title = $derived(
    passage.position_in_work
      ? `${workTitle} (${passage.position_in_work})`
      : workTitle
  );

  const passageTitle = $derived(authorName ? `${authorName}: ${title}` : title);

  // Styling based on type 
  const bgColor = $derived(type === "main" ? "bg-amber-100" :  "bg-amber-50");
  const borderColor = $derived(
    type === "main" ? "border-2 border-brand-650" : "border border-brand-650"
  );
  const label = $derived(
    type === "source" ? "[Source]" : type === "derivative" ? "[Derivative]" : type === "selected" ? "[Added]" : ""
  );
</script>


<div class="grid gap-4 {borderColor} rounded-t-md {bgColor}">
  <h2 class="flex justify-between bg-brand-650 p-4 text-lg ">
    <NavLink
      title="Show text comparisons for this pasage."
      href={`/tools/text-comparisons/${passage.jad_id}`}
      class="text-brand-50 font-semibold underline underline-offset-4 transition hover:text-brand-200"
    >
      (#{passage.id}) {passageTitle}
    </NavLink>
    {#if label}
      <span class="text-brand-50">{label}</span>
    {/if}
   
  </h2>

  <div class="max-h-125 overflow-y-auto p-4 text-brand-700 italic">
    {passage.text_paragraph || "No text available."}
  </div>

  <NavLink
    href={`/data/passages/${passage.jad_id}`}
    class="justify-self-end pr-3 pb-3 text-brand-600 underline decoration-dotted underline-offset-4 transition hover:text-brand-950"
  >
    See passage details
  </NavLink>
</div>