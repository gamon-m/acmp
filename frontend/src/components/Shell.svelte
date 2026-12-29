<script lang="ts">
  import type { Snippet } from "svelte";
  import { GLYPHS } from "$lib/glyphs";
  import { shellState, type Hint, type Page } from "$lib/tui.svelte";

  let {
    activeTab = $bindable<Page>("profiles"),
    actions,
    hints = [],
    children,
  }: {
    activeTab?: Page;
    actions?: Snippet;
    hints?: Hint[];
    children?: Snippet;
  } = $props();

  const tabs: { id: Page; label: string }[] = [
    { id: "profiles", label: "Profiles" },
    { id: "mods", label: "Mods" },
    { id: "settings", label: "Settings" },
  ];
</script>

<div class="tui-root">
  <div class="tui-titlebar">
    <span>
      <span class="glyph">{GLYPHS.terminal}</span>
      ACMP 1.0 <span class="dim">::</span> Assetto Corsa mod profiles
    </span>
    <span>
      <span class="glyph">{GLYPHS.bolt}</span>
      {shellState.activeProfiles} active {shellState.activeProfiles === 1
        ? "profile"
        : "profiles"}
    </span>
  </div>

  <div class="tui-actionbar">
    <div class="tui-tabs">
      {#each tabs as tab (tab.id)}
        <button
          type="button"
          class="tui-tab"
          class:on={activeTab === tab.id}
          aria-current={activeTab === tab.id ? "page" : undefined}
          onclick={() => (activeTab = tab.id)}
        >
          {tab.label}
        </button>
      {/each}
    </div>
    {#if actions}
      <span class="tui-sep"></span>
      <div class="tui-actions">{@render actions()}</div>
    {/if}
  </div>

  <main class="tui-main">{@render children?.()}</main>

  <div class="tui-cmd">
    <div class="tui-keys">
      {#each hints as hint (hint.keys)}
        <span>
          {#if hint.icon}<span class="glyph">{hint.icon}</span>{/if}<b>[{hint.keys}]</b>{hint.label}
        </span>
      {/each}
    </div>
    <div class="tui-cmd-right">
      <span class="glyph">{GLYPHS.windows}</span> ACMP 1.0 / local data
    </div>
  </div>
</div>
