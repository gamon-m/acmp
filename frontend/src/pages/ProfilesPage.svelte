<script lang="ts">
  import { onMount, tick } from "svelte";
  import { GLYPHS } from "$lib/glyphs";
  import { shellState, type Hint, type Page } from "$lib/tui.svelte";
  import Shell from "../components/Shell.svelte";
  import AddProfileDialog from "../components/AddProfileDialog.svelte";
  import EditProfileDialog from "../components/EditProfileDialog.svelte";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index";
  import {
    GetData,
    DeleteProfile,
    UpdateProfiles,
  } from "../../wailsjs/go/Main/App";

  interface Profile {
    id: number;
    name: string;
    category: string;
    path: string;
    modCount: number;
    active: boolean;
    auto_created: boolean;
  }

  type SortField = "name" | "category" | "modCount" | "active";

  let { activeTab = $bindable<Page>("profiles") }: { activeTab?: Page } =
    $props();

  let data = $state<any>(null);
  let searchQuery = $state("");
  let selectedCategory = $state("All");
  let sortField = $state<SortField>("name");
  let sortDirection = $state<"asc" | "desc">("asc");
  let profiles = $state<Profile[]>([]);
  let originalProfiles = $state<Profile[]>([]);
  let selectedId = $state<number | null>(null);
  let saving = $state(false);
  let addDialogOpen = $state(false);
  let editDialogOpen = $state(false);
  let editingProfile = $state<Profile | null>(null);
  let searchInput = $state<HTMLInputElement | null>(null);

  const categories = ["All", "Cars", "Tracks"];
  const hints: Hint[] = [
    { keys: "↑↓", label: "move" },
    { keys: "Space", label: "toggle" },
    { keys: "S", label: "save", icon: GLYPHS.save },
    { keys: "D", label: "discard", icon: GLYPHS.undo },
    { keys: "N", label: "new profile", icon: GLYPHS.plus },
    { keys: "/", label: "search", icon: GLYPHS.search },
  ];

  let changedProfiles = $derived(
    profiles.filter((p) => {
      const updated = originalProfiles.find((o) => o.id === p.id);
      return updated && updated.active !== p.active;
    }),
  );

  let filteredProfiles = $derived(getFilteredProfiles());

  async function loadProfiles() {
    try {
      const rawData = await GetData();
      data = rawData;
      profiles = (data.Profiles ?? []).map((p: any) => ({
        id: p.Id,
        name: p.Name,
        path: p.Path,
        category: p.Category,
        modCount: getModCount(p.Id),
        active: p.Active,
        auto_created: p.AutoCreated,
      }));
      originalProfiles = profiles.map((p) => ({ ...p }));
      syncActiveCount();
    } catch (error) {
      console.error("Failed to load profiles:", error);
    }
  }

  function getModsInProfile(profileId: number): string[] {
    if (!data || !data.ModProfiles) {
      return [];
    }
    const modsInProfile = data.ModProfiles.filter(
      (mp: any) => mp.ProfileId === profileId,
    );
    return modsInProfile.map((mp: any) => mp.ModDir);
  }

  function getModCount(profileId: number): number {
    return getModsInProfile(profileId).length;
  }

  function getFilteredProfiles() {
    let result = profiles.filter((p) => {
      const matchesSearch = p.name
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
      const matchesCategory =
        selectedCategory === "All" || p.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });

    result.sort((a, b) => {
      let comparison = 0;
      if (sortField === "name") {
        comparison = a.name.localeCompare(b.name);
      } else if (sortField === "category") {
        comparison = a.category.localeCompare(b.category);
      } else if (sortField === "modCount") {
        comparison = a.modCount - b.modCount;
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

  function syncActiveCount() {
    shellState.profileCount = profiles.length;
    shellState.activeProfiles = profiles.filter((p) => p.active).length;
  }

  function toggleActive(profile: Profile) {
    profile.active = !profile.active;
    syncActiveCount();
  }

  function categoryGlyph(category: string) {
    if (category === "Tracks") return GLYPHS.flag;
    if (category === "Cars") return GLYPHS.car;
    return GLYPHS.cubes;
  }

  async function deleteProfile(profile: Profile) {
    try {
      await DeleteProfile(profile.id);
    } catch (error) {
      console.error("Failed to delete profile:", error);
    }
  }

  function editProfile(profile: Profile) {
    editingProfile = profile;
    editDialogOpen = true;
  }

  async function handleSave() {
    if (changedProfiles.length === 0 || saving) return;

    const profileToSave = changedProfiles.map((p) => ({
      Id: p.id,
      Name: p.name,
      Path: p.path,
      Category: p.category,
      Active: p.active,
      AutoCreated: p.auto_created,
    }));

    saving = true;
    try {
      await UpdateProfiles(profileToSave);
    } catch (error) {
      console.error("Failed to update profiles:", error);
    } finally {
      saving = false;
    }
  }

  function discardChanges() {
    if (changedProfiles.length === 0) return;
    profiles = originalProfiles.map((p) => ({ ...p }));
    syncActiveCount();
  }

  async function revealSelected() {
    await tick();
    if (selectedId !== null) {
      document
        .getElementById(`profile-row-${selectedId}`)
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
    if (addDialogOpen || editDialogOpen) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (isTypingTarget(event.target)) {
      if (event.key === "Escape" && event.target === searchInput) {
        searchQuery = "";
        searchInput?.blur();
      }
      return;
    }

    if (
      event.target instanceof HTMLElement &&
      event.target.closest('[role="menu"]')
    ) {
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const list = filteredProfiles;
      if (list.length === 0) return;
      event.preventDefault();
      const index = list.findIndex((p) => p.id === selectedId);
      let nextIndex: number;
      if (index === -1) {
        nextIndex = event.key === "ArrowDown" ? 0 : list.length - 1;
      } else {
        const delta = event.key === "ArrowDown" ? 1 : -1;
        nextIndex = Math.min(list.length - 1, Math.max(0, index + delta));
      }
      selectedId = list[nextIndex].id;
      void revealSelected();
    } else if (event.key === " ") {
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("button, a")) return;
      event.preventDefault();
      const selected = profiles.find((p) => p.id === selectedId);
      if (selected) toggleActive(selected);
    } else if (event.key === "s" || event.key === "S") {
      event.preventDefault();
      void handleSave();
    } else if (event.key === "d" || event.key === "D") {
      event.preventDefault();
      discardChanges();
    } else if (event.key === "n" || event.key === "N") {
      event.preventDefault();
      addDialogOpen = true;
    } else if (event.key === "/") {
      event.preventDefault();
      searchInput?.focus();
      searchInput?.select();
    }
  }

  $effect(() => {
    shellState.dataVersion;
    void loadProfiles();
  });

  $effect(() => {
    const list = filteredProfiles;
    if (list.length === 0) {
      selectedId = null;
    } else if (selectedId === null || !list.some((p) => p.id === selectedId)) {
      selectedId = list[0].id;
    }
  });

  $effect(() => {
    if (!editDialogOpen) {
      editingProfile = null;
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
        placeholder="search profiles..."
        aria-label="Search profiles"
      />
    </div>
    <button
      type="button"
      class="tui-btn"
      onclick={() => (addDialogOpen = true)}
    >
      <span class="glyph">{GLYPHS.plus}</span> New profile
    </button>
    <button
      type="button"
      class="tui-btn tui-discard"
      disabled={changedProfiles.length === 0}
      onclick={discardChanges}
    >
      <span class="glyph">{GLYPHS.undo}</span> Discard
    </button>
    <button
      type="button"
      class="tui-btn-primary"
      disabled={changedProfiles.length === 0 || saving}
      onclick={handleSave}
    >
      <span class="glyph">{GLYPHS.save}</span> Save changes
    </button>
  {/snippet}

  <div class="tui-window">
    <div class="tui-whead">
      <div><span class="glyph">{GLYPHS.folder}</span>Profiles</div>
      <span>
        {filteredProfiles.length}
        {filteredProfiles.length === 1 ? "profile" : "profiles"}
      </span>
    </div>

    <div class="tui-prompt">
      <div class="tui-prompt-text">
        <b>&gt;</b>Switch a set of mods on or off, then save. Assetto Corsa
        picks up the change.
      </div>
      <div class="filter" aria-label="Filter by category">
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
    </div>

    <div class="cols">
      <span></span>
      {@render colHeader("Profile", "name")}
      {@render colHeader("Category", "category")}
      {@render colHeader("Mods", "modCount")}
      {@render colHeader("Active", "active")}
      <span></span>
    </div>

    <div class="rows tui-scroll" role="list" aria-label="Profiles">
      {#each filteredProfiles as profile (profile.id)}
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <div
          id={`profile-row-${profile.id}`}
          class="row"
          class:active={profile.active}
          class:selected={selectedId === profile.id}
          role="listitem"
          onclick={() => (selectedId = profile.id)}
          onkeydown={(event) => {
            if (event.target === event.currentTarget && event.key === "Enter") {
              selectedId = profile.id;
            }
          }}
        >
          <span class="ptr" aria-hidden="true">{GLYPHS.chevron}</span>
          <div class="pcell">
            <div class="name">{profile.name}</div>
            <div class="path">{profile.path}</div>
          </div>
          <span class="cat">
            <span class="glyph">{categoryGlyph(profile.category)}</span>
            {profile.category}
          </span>
          <span class="mods">
            <span class="glyph">{GLYPHS.cubes}</span>
            {profile.modCount} {profile.modCount === 1 ? "mod" : "mods"}
          </span>
          <button
            type="button"
            class="toggle"
            role="switch"
            aria-checked={profile.active}
            aria-label={`Toggle ${profile.name}`}
            onclick={(event) => {
              event.stopPropagation();
              selectedId = profile.id;
              toggleActive(profile);
            }}
          >
            <span class="box"><span class="knob"></span></span>
          </button>
          <div class="more-cell">
            {#if profile.auto_created}
              <span
                class="more-lock glyph"
                role="img"
                aria-label="Auto-created profile"
                title="Auto-created profile">{GLYPHS.lock}</span
              >
            {:else}
              <DropdownMenu.Root>
                <DropdownMenu.Trigger
                  class="more-btn"
                  aria-label={`Actions for ${profile.name}`}
                >
                  <span class="glyph">{GLYPHS.more}</span>
                </DropdownMenu.Trigger>
                <DropdownMenu.Content align="end">
                  <DropdownMenu.Item onclick={() => editProfile(profile)}>
                    <span class="glyph">{GLYPHS.edit}</span>
                    Edit
                  </DropdownMenu.Item>
                  <DropdownMenu.Separator />
                  <DropdownMenu.Item
                    variant="destructive"
                    onclick={() => deleteProfile(profile)}
                  >
                    <span class="glyph">{GLYPHS.trash}</span>
                    Delete
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Root>
            {/if}
          </div>
        </div>
      {:else}
        <div class="empty">
          <span class="glyph">{GLYPHS.folder}</span>
          No profiles match.
        </div>
      {/each}
    </div>
  </div>

  <AddProfileDialog bind:open={addDialogOpen} />
  <EditProfileDialog
    bind:open={editDialogOpen}
    profileId={editingProfile ? String(editingProfile.id) : ""}
    initialProfileName={editingProfile?.name ?? ""}
    initialCategory={editingProfile?.category ?? "Cars"}
    preselectedMods={new Set(getModsInProfile(editingProfile?.id ?? -1))}
  />
</Shell>

<style>
  .filter {
    flex: none;
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .cols,
  .row {
    display: grid;
    grid-template-columns: 16px 1fr 116px 112px 76px 30px;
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
    height: 56px;
    padding: 0 34px 0 12px;
    border-bottom: 1px solid #1a2228;
    background: transparent;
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
  }

  .name {
    height: 22px;
    display: flex;
    align-items: center;
    overflow: hidden;
    color: #8e99a1;
    font-size: 15px;
    font-weight: 700;
    line-height: 1;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .path {
    display: block;
    min-height: 15px;
    margin-top: 3px;
    overflow: hidden;
    color: #5f6b73;
    font-size: 12px;
    line-height: 1.25;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .cat,
  .mods {
    display: flex;
    align-items: center;
    gap: 6px;
    color: #76828a;
    font-size: 13.5px;
    white-space: nowrap;
  }

  .cat .glyph,
  .mods .glyph {
    font-size: 12.5px;
    color: #66727a;
  }

  .toggle {
    width: 56px;
    height: 28px;
    display: grid;
    place-items: center;
    background: transparent;
  }

  .box {
    position: relative;
    display: block;
    width: 44px;
    height: 20px;
    background: #0a0e11;
    border: 1px solid #3b464e;
  }

  .knob {
    position: absolute;
    top: 2px;
    left: 2px;
    display: block;
    width: 14px;
    height: 14px;
    background: #66727b;
  }

  .more-cell {
    display: grid;
    place-items: center;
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

  .row.active .cat,
  .row.active .mods {
    color: #c9d1d6;
  }

  .row.active .cat .glyph,
  .row.active .mods .glyph {
    color: var(--red-hi);
  }

  .row.active .box {
    background: var(--red);
    border-color: #f1685e;
  }

  .row.active .knob {
    left: 26px;
    background: #fff5ee;
  }

  .row.active :global(.more-btn),
  .row.active .more-lock {
    color: #a7b0b6;
  }

  .empty {
    height: 56px;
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
