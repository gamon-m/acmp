<script lang="ts">
  import { onMount } from "svelte";
  import { EventsOn, EventsOff } from "../wailsjs/runtime/runtime";
  import { GetData } from "../wailsjs/go/Main/App";
  import { shellState, type Page } from "$lib/tui.svelte";
  import ProfilesPage from "./pages/ProfilesPage.svelte";
  import ModsPage from "./pages/ModsPage.svelte";
  import SettingsPage from "./pages/SettingsPage.svelte";

  let activeTab = $state<Page>("profiles");

  async function refreshCounts() {
    try {
      const data = await GetData();
      const profiles = data.Profiles ?? [];
      shellState.profileCount = profiles.length;
      shellState.activeProfiles = profiles.filter((p) => p.Active).length;
    } catch (error) {
      console.error("Failed to load counts:", error);
    }
  }

  $effect(() => {
    activeTab;
    refreshCounts();
  });

  onMount(() => {
    EventsOn("data-updated", async () => {
      await refreshCounts();
      shellState.dataVersion += 1;
    });

    return () => {
      EventsOff("data-updated");
    };
  });
</script>

{#if activeTab === "profiles"}
  <ProfilesPage bind:activeTab />
{:else if activeTab === "mods"}
  <ModsPage bind:activeTab />
{:else}
  <SettingsPage bind:activeTab />
{/if}
