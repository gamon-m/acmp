<script lang="ts">
  import { onMount, tick } from "svelte";
  import { GLYPHS } from "$lib/glyphs";
  import { shellState, type Hint, type Page } from "$lib/tui.svelte";
  import Shell from "../components/Shell.svelte";
  import { GetData, RefreshData } from "../../wailsjs/go/Main/App";

  interface Mod {
    dir: string;
    name: string;
    category: string;
    active: boolean;
    inProfile: boolean;
    lastModified: string;
  }

  type SortField = "name" | "category" | "active";

  let { activeTab = $bindable<Page>("mods") }: { activeTab?: Page } = $props();

  let searchQuery = $state("");
  let selectedCategory = $state("All");
  let sortField = $state<SortField>("name");
  let sortDirection = $state<"asc" | "desc">("asc");
  let mods = $state<Mod[]>([]);
  let selectedDir = $state<string | null>(null);
  let refreshing = $state(false);
  let searchInput = $state<HTMLInputElement | null>(null);

  const categories = ["All", "Cars", "Tracks"];
  const hints: Hint[] = [
    { keys: "↑↓", label: "move" },
    { keys: "/", label: "search", icon: GLYPHS.search },
    { keys: "R", label: "refresh", icon: GLYPHS.refresh },
  ];

  let filteredMods = $derived(getFilteredMods());

  function getFilteredMods() {
    const result = mods.filter((m) => {
      const matchesSearch = m.name
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
      const matchesCategory =
        selectedCategory === "All" ||
        m.category.toLowerCase() === selectedCategory.toLowerCase();
      return matchesSearch && matchesCategory;
    });

    result.sort((a, b) => {
      let comparison = 0;
      if (sortField === "name") {
        comparison = a.name.localeCompare(b.name);
      } else if (sortField === "category") {
        comparison = a.category.localeCompare(b.category);
      } else if (sortField === "active") {
        comparison = a.active === b.active ? 0 : a.active ? -1 : 1;
      }
      return sortDirection === "asc" ? comparison : -comparison;
    });

    return result;
  }

  function toggleSort(field: SortField) {
    if (sortField === field) {
      sortDirection = sortDirection === "asc" ? "desc" : "asc";
    } else {
      sortField = field;
      sortDirection = "asc";
    }
  }

  function categoryGlyph(category: string) {
    const value = category.toLowerCase();
    if (value === "tracks") return GLYPHS.flag;
    if (value === "cars") return GLYPHS.car;
    return GLYPHS.cubes;
  }

  async function loadMods() {
    try {
      const data = await GetData();
      mods = (data.Mods ?? []).map((m) => ({
        dir: m.Dir,
        name: m.Name,
        category: m.Category,
        active: m.Active,
        inProfile: m.InProfile,
        lastModified: m.LastModified,
      }));
    } catch (error) {
      console.error("Failed to load mods:", error);
    }
  }

  async function refreshMods() {
    if (refreshing) return;
    refreshing = true;
    try {
      await RefreshData();
    } catch (error) {
      console.error("Failed to refresh mods:", error);
    } finally {
      refreshing = false;
    }
  }

  async function revealSelected() {
    await tick();
    if (selectedDir !== null) {
      document
        .getElementById(`mod-row-${selectedDir}`)
        ?.scrollIntoView({ block: "nearest" });
    }
  }

  function isTypingTarget(target: EventTarget | null) {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return (
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SELECT" ||
      target.isContentEditable
    );
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (isTypingTarget(event.target)) {
      if (event.key === "Escape" && event.target === searchInput) {
        searchQuery = "";
        searchInput?.blur();
      }
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const list = filteredMods;
      if (list.length === 0) return;
      event.preventDefault();
      const index = list.findIndex((m) => m.dir === selectedDir);
      let nextIndex: number;
      if (index === -1) {
        nextIndex = event.key === "ArrowDown" ? 0 : list.length - 1;
      } else {
        const delta = event.key === "ArrowDown" ? 1 : -1;
        nextIndex = Math.min(list.length - 1, Math.max(0, index + delta));
      }
      selectedDir = list[nextIndex].dir;
      void revealSelected();
    } else if (event.key === "/") {
      event.preventDefault();
      searchInput?.focus();
      searchInput?.select();
    } else if (event.key === "r" || event.key === "R") {
      event.preventDefault();
      void refreshMods();
    }
  }

  $effect(() => {
    shellState.dataVersion;
    void loadMods();
  });

  $effect(() => {
    const list = filteredMods;
    if (list.length === 0) {
      selectedDir = null;
    } else if (
      selectedDir === null ||
      !list.some((m) => m.dir === selectedDir)
    ) {
      selectedDir = list[0].dir;
    }
  });

  onMount(() => {
    window.addEventListener("keydown", handleKeydown);
    return () => window.removeEventListener("keydown", handleKeydown);
  });
</script>

{#snippet colHeader(label: string, field: SortField)}
  <button type="button" class="tui-col-btn" onclick={() => toggleSort(field)}>
    {label}
    {#if sortField === field}
      <span class="tui-sort-mark">{sortDirection === "asc" ? "↑" : "↓"}</span>
    {/if}
  </button>
{/snippet}

<Shell bind:activeTab {hints}>
  {#snippet actions()}
    <div class="tui-search">
      <span class="glyph">{GLYPHS.search}</span>
      <input
        bind:this={searchInput}
        bind:value={searchQuery}
        type="text"
        placeholder="search mods..."
        aria-label="Search mods"
      />
    </div>
    <div class="category-filter" aria-label="Filter by category">
      {#each categories as category (category)}
        <button
          type="button"
          class="tui-chip"
          class:on={selectedCategory === category}
          aria-pressed={selectedCategory === category}
          onclick={() => (selectedCategory = category)}
        >
          {category}
        </button>
      {/each}
    </div>
    <button
      type="button"
      class="tui-btn"
      disabled={refreshing}
      onclick={refreshMods}
    >
      <span class="glyph">{GLYPHS.refresh}</span> Refresh
    </button>
  {/snippet}

  <div class="tui-window">
    <div class="tui-whead">
      <div><span class="glyph">{GLYPHS.cubes}</span>Mods</div>
      <span>{filteredMods.length} {filteredMods.length === 1 ? "mod" : "mods"}</span>
    </div>

    <div class="tui-prompt">
      <div class="tui-prompt-text">
        <b>&gt;</b>Every mod found in your mods folder. Active mods are linked
        into Assetto Corsa.
      </div>
    </div>

    <div class="cols">
      <span></span>
      {@render colHeader("Mod", "name")}
      {@render colHeader("Category", "category")}
      {@render colHeader("Active", "active")}
    </div>

    <div class="rows tui-scroll">
      {#each filteredMods as mod (mod.dir)}
        <button
          type="button"
          id={`mod-row-${mod.dir}`}
          class="row"
          class:active={mod.active}
          class:selected={selectedDir === mod.dir}
          onclick={() => (selectedDir = mod.dir)}
        >
          <span class="ptr" aria-hidden="true">{GLYPHS.chevron}</span>
          <span class="pcell">
            <span class="name">{mod.name}</span>
            <span class="path">{mod.dir}</span>
          </span>
          <span class="cat">
            <span class="glyph">{categoryGlyph(mod.category)}</span>
            {mod.category}
          </span>
          <span class="status">{mod.active ? "Active" : "Inactive"}</span>
        </button>
      {:else}
        <div class="empty">
          <span class="glyph">{GLYPHS.cubes}</span>
          No mods match.
        </div>
      {/each}
    </div>
  </div>
</Shell>

<style>
  .category-filter {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .cols,
  .row {
    display: grid;
    grid-template-columns: 16px 1fr 116px 96px;
    align-items: center;
    column-gap: 12px;
  }

  .cols {
    flex: none;
    height: 29px;
    padding: 0 45px 0 12px;
    border-bottom: 1px solid var(--line2);
    color: #929da5;
    font-size: 12.5px;
    font-weight: 400;
  }

  .rows {
    flex: 1;
    min-height: 0;
    overflow-y: scroll;
    overflow-x: hidden;
  }

  .row {
    width: 100%;
    height: 52px;
    padding: 0 34px 0 12px;
    border-bottom: 1px solid #1a2228;
    background: transparent;
    color: inherit;
    font-size: 14px;
    text-align: left;
  }

  .row.selected {
    background: #0d1216;
    box-shadow: inset 0 0 0 1px #39454d;
  }

  .ptr {
    color: var(--red-hi);
    font-size: 11px;
    visibility: hidden;
  }

  .pcell {
    min-width: 0;
    display: block;
  }

  .name {
    height: 22px;
    display: flex;
    align-items: center;
    overflow: hidden;
    color: #a9b3ba;
    font-size: 15px;
    font-weight: 700;
    line-height: 1;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .path {
    display: block;
    margin-top: 2px;
    overflow: hidden;
    color: #5f6b73;
    font-size: 12px;
    line-height: 1.25;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .cat {
    display: flex;
    align-items: center;
    gap: 6px;
    color: #76828a;
    font-size: 13.5px;
    white-space: nowrap;
  }

  .cat .glyph {
    color: #66727a;
    font-size: 12.5px;
  }

  .status {
    color: #76828a;
    font-size: 13.5px;
    white-space: nowrap;
  }

  .row.active {
    background: #171011;
    border-bottom-color: #2a1c1d;
  }

  .row.active.selected {
    background: #171011;
    box-shadow: inset 0 0 0 1px #5a3a3b;
  }

  .row.active .ptr {
    visibility: visible;
  }

  .row.active .name {
    color: #f3f4f0;
  }

  .row.active .path {
    color: #a2acb3;
  }

  .row.active .cat {
    color: #c9d1d6;
  }

  .row.active .cat .glyph {
    color: var(--red-hi);
  }

  .row.active .status {
    color: #f3f4f0;
  }

  .empty {
    height: 52px;
    padding: 0 12px;
    display: flex;
    align-items: center;
    gap: 8px;
    color: #76828a;
    font-size: 13.5px;
  }

  .empty .glyph {
    color: #66727a;
  }
</style>
