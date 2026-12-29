<script lang="ts">
  import { onMount, type Snippet } from "svelte";
  import { GLYPHS } from "$lib/glyphs";
  import { shellState, type Hint, type Page } from "$lib/tui.svelte";
  import {
    Quit,
    WindowIsMaximised,
    WindowMinimise,
    WindowToggleMaximise,
  } from "../../wailsjs/runtime/runtime";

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

  let maximised = $state(false);

  async function syncMaximised() {
    try {
      if (
        typeof window !== "undefined" &&
        (window as any).runtime?.WindowIsMaximised
      ) {
        maximised = await WindowIsMaximised();
      }
    } catch {
      maximised = false;
    }
  }

  function minimiseWindow() {
    WindowMinimise();
  }

  function toggleMaximiseWindow() {
    WindowToggleMaximise();
    setTimeout(syncMaximised, 60);
  }

  function closeWindow() {
    Quit();
  }

  function handleTitlebarDoubleClick(event: MouseEvent) {
    if (
      event.target instanceof HTMLElement &&
      event.target.closest(".tui-titlebar-controls")
    ) {
      return;
    }
    toggleMaximiseWindow();
  }

  function handleTabShortcut(event: KeyboardEvent) {
    if (!event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.querySelector('[data-slot="dialog-content"]')) return;

    const current = tabs.findIndex((tab) => tab.id === activeTab);
    if (event.key === "Tab") {
      event.preventDefault();
      const delta = event.shiftKey ? -1 : 1;
      activeTab = tabs[(current + delta + tabs.length) % tabs.length].id;
    } else if (event.key === "PageDown") {
      event.preventDefault();
      activeTab = tabs[(current + 1) % tabs.length].id;
    } else if (event.key === "PageUp") {
      event.preventDefault();
      activeTab = tabs[(current - 1 + tabs.length) % tabs.length].id;
    } else if (event.key === "1" || event.key === "2" || event.key === "3") {
      event.preventDefault();
      activeTab = tabs[Number(event.key) - 1].id;
    }
  }

  onMount(() => {
    void syncMaximised();
    window.addEventListener("resize", syncMaximised);
    window.addEventListener("keydown", handleTabShortcut);
    return () => {
      window.removeEventListener("resize", syncMaximised);
      window.removeEventListener("keydown", handleTabShortcut);
    };
  });
</script>

<div class="tui-root">
  <div
    class="tui-titlebar"
    role="presentation"
    ondblclick={handleTitlebarDoubleClick}
  >
    <span class="tui-titlebar-title">
      <svg
        class="tui-titlebar-mark"
        viewBox="0 0 128 128"
        width="17"
        height="17"
        aria-hidden="true"
      >
        <rect width="128" height="128" fill="#07090B" />
        <rect
          x="2"
          y="2"
          width="124"
          height="124"
          fill="none"
          stroke="#2B353C"
          stroke-width="2"
        />
        <rect
          x="26"
          y="32"
          width="76"
          height="28"
          fill="#D62B22"
          stroke="#F1685E"
          stroke-width="2"
        />
        <rect x="80" y="38" width="16" height="16" fill="#FFF5EE" />
        <rect
          x="26"
          y="68"
          width="76"
          height="28"
          fill="#0A0E11"
          stroke="#3B464E"
          stroke-width="2"
        />
        <rect x="32" y="74" width="16" height="16" fill="#66727B" />
      </svg>
      ACMP <span class="dim">::</span> Assetto Corsa mod profiles
    </span>
    <div class="tui-titlebar-right">
      <span class="tui-titlebar-stat">
        <span class="glyph">{GLYPHS.bolt}</span>
        {shellState.activeProfiles} active {shellState.activeProfiles === 1
          ? "profile"
          : "profiles"}
      </span>
      <div class="tui-titlebar-controls">
        <button
          type="button"
          class="tui-titlebar-btn"
          aria-label="Minimize"
          title="Minimize"
          onclick={minimiseWindow}
        >
          <span class="glyph">{GLYPHS.windowMin}</span>
        </button>
        <button
          type="button"
          class="tui-titlebar-btn"
          aria-label={maximised ? "Restore" : "Maximize"}
          title={maximised ? "Restore" : "Maximize"}
          onclick={toggleMaximiseWindow}
        >
          <span class="glyph"
            >{maximised ? GLYPHS.windowRestore : GLYPHS.windowMax}</span
          >
        </button>
        <button
          type="button"
          class="tui-titlebar-btn close"
          aria-label="Close"
          title="Close"
          onclick={closeWindow}
        >
          <span class="glyph">{GLYPHS.close}</span>
        </button>
      </div>
    </div>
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
      <span><b>[Ctrl+Tab]</b>switch tab</span>
    </div>
  </div>
</div>
