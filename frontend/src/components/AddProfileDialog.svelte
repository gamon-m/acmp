<script lang="ts">
  import { untrack } from "svelte";
  import * as Dialog from "$lib/components/ui/dialog/index";
  import { GLYPHS } from "$lib/glyphs";
  import { GetData, SaveProfile } from "../../wailsjs/go/Main/App";

  let {
    editMode = false,
    profileId = "",
    initialProfileName = "",
    initialCategory = "Cars",
    preselectedMods = new Set<string>(),
    open = $bindable(false),
  }: {
    editMode?: boolean;
    profileId?: string;
    initialProfileName?: string;
    initialCategory?: string;
    preselectedMods?: Set<string>;
    open?: boolean;
  } = $props();

  let profileName = $state<string>("");
  let selectedMods = $state<Set<string>>(new Set());
  let selectedCategory = $state<string>("Cars");
  let searchQuery = $state<string>("");
  let sortField = $state<"name" | "lastModified">("name");
  let sortDirection = $state<"asc" | "desc">("asc");
  let hideUsedMods = $state<boolean>(false);
  let errorMessage = $state<string>("");
  let saving = $state<boolean>(false);

  interface Mod {
    dir: string;
    name: string;
    category: string;
    active: boolean;
    inProfile: boolean;
    lastModified: string;
  }

  let mods = $state<Mod[]>([]);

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

  function getFormattedDate(dateTimeStr: string) {
    const date = new Date(dateTimeStr);
    return date.toLocaleDateString();
  }

  function getFilteredMods() {
    const result = mods.filter((m) => {
      const matchesSearch = m.name
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
      const matchesCategory =
        selectedCategory === "All" ||
        m.category.toLowerCase() === selectedCategory.toLowerCase();
      const notInProfiles = !hideUsedMods || !m.inProfile;
      return matchesSearch && matchesCategory && notInProfiles;
    });

    result.sort((a, b) => {
      let comparison = 0;
      if (sortField === "name") {
        comparison = a.name.localeCompare(b.name);
      }
      if (sortField === "lastModified") {
        comparison =
          new Date(a.lastModified).getTime() -
          new Date(b.lastModified).getTime();
      }
      return sortDirection === "asc" ? comparison : -comparison;
    });

    return result;
  }

  let filteredMods = $derived(getFilteredMods());

  function toggleSort(field: "name" | "lastModified") {
    if (sortField === field) {
      sortDirection = sortDirection === "asc" ? "desc" : "asc";
    } else {
      sortField = field;
      sortDirection = "asc";
    }
  }

  function toggleSelection(modId: string) {
    if (selectedMods.has(modId)) {
      selectedMods.delete(modId);
    } else {
      selectedMods.add(modId);
    }
    selectedMods = new Set(selectedMods);
  }

  function modCountLabel(count: number) {
    return `${count} mod${count !== 1 ? "s" : ""} selected`;
  }

  function resetForm() {
    profileName = "";
    selectedCategory = "Cars";
    searchQuery = "";
    sortField = "name";
    sortDirection = "asc";
    hideUsedMods = false;
    selectedMods = new Set();
    errorMessage = "";
    open = false;
  }

  function initForm() {
    profileName = initialProfileName;
    selectedCategory = initialCategory;
    selectedMods = new Set(preselectedMods);
    searchQuery = "";
    sortField = "name";
    sortDirection = "asc";
    hideUsedMods = false;
    errorMessage = "";
    open = true;
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (profileName.trim() === "") {
      errorMessage = "Enter a profile name.";
      return;
    }
    if (saving) return;

    saving = true;
    errorMessage = "";
    const profileData = {
      id: profileId,
      name: profileName.trim(),
      category: selectedCategory,
      mods: Array.from(selectedMods),
    };

    try {
      await SaveProfile(profileData);
      resetForm();
    } catch (error) {
      console.error("Failed to save profile:", error);
      errorMessage = "Could not save profile.";
    } finally {
      saving = false;
    }
  }

  $effect(() => {
    if (open) {
      untrack(() => {
        void loadMods();
        initForm();
      });
    }
  });
</script>

<Dialog.Root
  bind:open
  onOpenChange={(next) => {
    if (!next) resetForm();
  }}
>
  <Dialog.Content class="w-[660px]" showCloseButton={true}>
    <div class="tui-dialog-bar">
      <span class="glyph">{editMode ? GLYPHS.edit : GLYPHS.plus}</span>
      <Dialog.Title>{editMode ? "Edit profile" : "New profile"}</Dialog.Title>
    </div>
    <Dialog.Description class="tui-dialog-copy">
      <b>&gt;</b>{editMode
        ? "Rename the profile or change the mods it includes."
        : "Name the profile and pick the mods it includes."}
    </Dialog.Description>

    <form class="dialog-form" onsubmit={handleSubmit} novalidate>
      <div class="dialog-body tui-scroll">
        <div class="field">
          <label class="field-label" for="profile-name">Profile name</label>
          <input
            id="profile-name"
            class="tui-input"
            type="text"
            placeholder="e.g. GT3 Sprint"
            autocomplete="off"
            bind:value={profileName}
            oninput={() => (errorMessage = "")}
          />
          {#if errorMessage}
            <p class="form-error">{errorMessage}</p>
          {/if}
        </div>

        <div class="field">
          <span class="field-label">Category</span>
          <div class="cat-row">
            {#each ["Cars", "Tracks"] as category (category)}
              <button
                type="button"
                class="tui-chip cat-chip"
                class:on={selectedCategory === category}
                aria-pressed={selectedCategory === category}
                onclick={() => (selectedCategory = category)}
              >
                {category}
              </button>
            {/each}
          </div>
        </div>

        <div class="field">
          <span class="field-label">Mods</span>
          <div class="mods-bar">
            <div class="tui-search">
              <span class="glyph">{GLYPHS.search}</span>
              <input
                type="text"
                placeholder="search mods..."
                aria-label="Search mods"
                bind:value={searchQuery}
              />
            </div>
            <button
              type="button"
              class="check-line"
              role="checkbox"
              aria-checked={hideUsedMods}
              onclick={() => (hideUsedMods = !hideUsedMods)}
            >
              <span class="tui-check" class:on={hideUsedMods}>
                {#if hideUsedMods}
                  <span class="glyph">{GLYPHS.check}</span>
                {/if}
              </span>
              Only show unused mods
            </button>
          </div>

          <div class="pick-box">
            <div class="pick-head">
              <button
                type="button"
                class="tui-col-btn"
                onclick={() => toggleSort("name")}
              >
                Mod
                {#if sortField === "name"}
                  <span class="tui-sort-mark">
                    {sortDirection === "asc" ? "↑" : "↓"}
                  </span>
                {/if}
              </button>
              <button
                type="button"
                class="tui-col-btn"
                onclick={() => toggleSort("lastModified")}
              >
                Last modified
                {#if sortField === "lastModified"}
                  <span class="tui-sort-mark">
                    {sortDirection === "asc" ? "↑" : "↓"}
                  </span>
                {/if}
              </button>
              <span></span>
            </div>
            <div class="pick-list tui-scroll">
              {#each filteredMods as mod (mod.dir)}
                <button
                  type="button"
                  class="pick-row"
                  class:picked={selectedMods.has(mod.dir)}
                  onclick={() => toggleSelection(mod.dir)}
                >
                  <span class="pick-name">{mod.name}</span>
                  <span class="pick-date">
                    {getFormattedDate(mod.lastModified)}
                  </span>
                  <span
                    class="tui-check"
                    class:on={selectedMods.has(mod.dir)}
                  >
                    {#if selectedMods.has(mod.dir)}
                      <span class="glyph">{GLYPHS.check}</span>
                    {/if}
                  </span>
                </button>
              {:else}
                <div class="pick-empty">No mods match.</div>
              {/each}
            </div>
          </div>
          <p class="pick-count">{modCountLabel(selectedMods.size)}</p>
        </div>
      </div>

      <div class="tui-dialog-foot">
        <button type="button" class="tui-btn" onclick={resetForm}>
          Cancel
        </button>
        <button type="submit" class="tui-btn-primary" disabled={saving}>
          <span class="glyph">{editMode ? GLYPHS.save : GLYPHS.plus}</span>
          {editMode ? "Save" : "Create"}
        </button>
      </div>
    </form>
  </Dialog.Content>
</Dialog.Root>

<style>
  .dialog-form {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .dialog-body {
    flex: 1;
    min-height: 0;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    overflow-y: auto;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .field-label {
    color: #929da5;
    font-size: 12.5px;
  }

  .form-error {
    color: var(--red-hi);
    font-size: 12px;
  }

  .cat-row {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .cat-chip {
    height: 26px;
    padding: 0 10px;
    font-size: 13px;
  }

  .mods-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .mods-bar .tui-search {
    flex: 0 1 236px;
    width: 236px;
  }

  .check-line {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    color: #aab4bb;
    font-size: 12.5px;
    white-space: nowrap;
  }

  .pick-box {
    background: #07090b;
    border: 1px solid #242c33;
  }

  .pick-head,
  .pick-row {
    display: grid;
    grid-template-columns: 1fr 120px 22px;
    align-items: center;
    column-gap: 8px;
  }

  .pick-head {
    height: 26px;
    padding: 0 19px 0 8px;
    border-bottom: 1px solid #242c33;
    color: #929da5;
    font-size: 12px;
  }

  .pick-list {
    height: 236px;
    overflow-y: scroll;
  }

  .pick-row {
    width: 100%;
    height: 30px;
    padding: 0 8px;
    background: transparent;
    border-bottom: 1px solid #1a2228;
    color: #b4bdc3;
    font-size: 13px;
    text-align: left;
  }

  .pick-row:hover {
    background: #0e1418;
  }

  .pick-row.picked {
    background: #171011;
    color: #f3f4f0;
  }

  .pick-row.picked:hover {
    background: #1c1415;
  }

  .pick-name,
  .pick-date {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .pick-date {
    color: #76828a;
    font-size: 12px;
  }

  .pick-row.picked .pick-date {
    color: #a2acb3;
  }

  .pick-row .tui-check {
    justify-self: center;
  }

  .pick-empty {
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #76828a;
    font-size: 13px;
  }

  .pick-count {
    color: #8b959d;
    font-size: 12px;
    text-align: right;
  }
</style>
