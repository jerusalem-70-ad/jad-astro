<script lang="ts">
  export let title: string;
  export let help: string = "";

  const id = title.toLowerCase().replace(/\W+/g, "-");
</script>

<div class="text-xs border border-neutral-200 shadow-xs bg-brand-700/10 rounded-md p-2">
  <details class="group">
    <summary class="flex justify-between gap-2 font-semibold cursor-pointer uppercase">
      <div class="flex items-center gap-2">
        <h3 class="font-semibold">{title}</h3>
        {#if help}
          <button
            popovertarget="{id}-popover"
            style="anchor-name: --{id}"
            class="rounded-md border bg-white/55 border-neutral-300 px-1 py-0.5 cursor-help uppercase"
          >
            Info
          </button>
          <div
            popover
            id="{id}-popover"
            style="position-anchor: --{id}"
            class="[position-area:bottom_span-right] rounded-md border border-neutral-200 bg-white p-2 shadow-md normal-case"
          >
            {help}
          </div>
        {/if}
      </div>

      <svg
        class="w-4 h-4 text-neutral-500 group-open:rotate-180 transition-transform"
        fill="none" stroke="currentColor" viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
      </svg>
    </summary>

    <slot />  
  </details>
</div>