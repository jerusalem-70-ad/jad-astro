<script lang="ts">
import {setValues} from "@/stores/jad_store"
import NavLink from "@/components/nav-link.svelte"

let {id} : {id: string | number } = $props();
function writeInStore() {
    setValues("rec_id", [String(id)])
}

</script>
<NavLink href={"/tools/dashboard"} onclick ={writeInStore}  class="cursor-pointer w-60 rounded-md text-center p-2 font-semibold bg-brand-800/90 hover:bg-brand-700 text-brand-50">
See in dashboard
</NavLink>