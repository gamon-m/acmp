<script lang="ts">
  import { onMount } from "svelte";
  import * as Dialog from "$lib/components/ui/dialog/index";
  import { GLYPHS } from "$lib/glyphs";
  import { shellState, type Hint, type Page } from "$lib/tui.svelte";
  import Shell from "../components/Shell.svelte";
  import {
    GetSettings,
    SaveSettings,
    OpenFolderDialog,
    ResetData,
  } from "../../wailsjs/go/Main/App";

  interface Settings {
    assetto_corsa_path: string;
    mods_path: string;
    automatic_profiles: boolean;
  }

  let { activeTab = $bindable<Page>("settings") }: { activeTab?: Page } =
    $props();

  let settings = $state<Settings>({
    assetto_corsa_path: "",
    mods_path: "",
    automatic_profiles: false,
  });
  let resetDialogOpen = $state(false);
  let saving = $state(false);
  let resetting = $state(false);
  let statusMessage = $state("");
  let statusError = $state(false);

  const hints: Hint[] = [{ keys: "S", label: "save", icon: GLYPHS.save }];

  async function loadSettings() {
    try {
      const loadedSettings = await GetSettings();
      settings = {
        assetto_corsa_path: loadedSettings.assetto_corsa_path ?? "",
        mods_path: loadedSettings.mods_path ?? "",
        automatic_profiles: Boolean(loadedSettings.automatic_profiles),
      };
    } catch (error) {
      console.error("Failed to load settings:", error);
    }
  }

  async function selectModFolder() {
    try {
      const selectedPath = await OpenFolderDialog("mods");
      if (selectedPath) {
        settings.mods_path = selectedPath;
      }
    } catch (error) {
      console.error("Failed to select mod folder:", error);
    }
  }

  async function selectRootFolder() {
    try {
      const selectedPath = await OpenFolderDialog("Assetto Corsa root");
      if (selectedPath) {
        settings.assetto_corsa_path = selectedPath;
      }
    } catch (error) {
      console.error("Failed to select root folder:", error);
    }
  }

  async function saveSettings() {
    if (saving) return;
    saving = true;
    try {
      await SaveSettings(settings);
      statusError = false;
      statusMessage = "Settings saved.";
    } catch (error) {
      console.error("Failed to save settings:", error);
      statusError = true;
      statusMessage = "Could not save settings.";
    } finally {
      saving = false;
    }
  }

  async function resetApp() {
    if (resetting) return;
    resetting = true;
    try {
      await ResetData();
      await loadSettings();
      resetDialogOpen = false;
      statusError = false;
      statusMessage = "All data deleted.";
    } catch (error) {
      console.error("Failed to reset application:", error);
      resetDialogOpen = false;
      statusError = true;
      statusMessage = "Could not reset ACMP.";
    } finally {
      resetting = false;
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (resetDialogOpen) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target instanceof HTMLElement) {
      const tag = event.target.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        event.target.isContentEditable
      ) {
        return;
      }
    }
    if (event.key === "s" || event.key === "S") {
      event.preventDefault();
      void saveSettings();
    }
  }

  $effect(() => {
    shellState.dataVersion;
    void loadSettings();
  });

  onMount(() => {
    window.addEventListener("keydown", handleKeydown);
    return () => window.removeEventListener("keydown", handleKeydown);
  });
</script>

<Shell bind:activeTab {hints}>
  {#snippet actions()}
    {#if statusMessage}
      <span class="status-msg" class:error={statusError}>{statusMessage}</span>
    {/if}
    <button
      type="button"
      class="tui-btn-primary"
      disabled={saving}
      onclick={saveSettings}
    >
      <span class="glyph">{GLYPHS.save}</span> Save settings
    </button>
  {/snippet}

  <div class="tui-window">
    <div class="tui-whead">
      <div><span class="glyph">{GLYPHS.gear}</span>Settings</div>
      <span>local</span>
    </div>

    <div class="tui-prompt">
      <div class="tui-prompt-text">
        <b>&gt;</b>Point ACMP at your Assetto Corsa install and your mods
        folder, then save.
      </div>
    </div>

    <div class="settings-scroll tui-scroll">
      <section class="section">
        <div class="section-head">
          <span class="glyph">{GLYPHS.folder}</span>Folders
        </div>
        <div class="section-body">
          <div class="field-row">
            <label class="field-label" for="mods-folder">Mods folder</label>
            <input
              id="mods-folder"
              class="tui-input"
              type="text"
              placeholder="Not set"
              readonly
              value={settings.mods_path}
            />
            <button type="button" class="tui-btn" onclick={selectModFolder}>
              <span class="glyph">{GLYPHS.folder}</span> Browse
            </button>
          </div>
          <div class="field-row">
            <label class="field-label" for="root-folder">
              Assetto Corsa folder
            </label>
            <input
              id="root-folder"
              class="tui-input"
              type="text"
              placeholder="Not set"
              readonly
              value={settings.assetto_corsa_path}
            />
            <button type="button" class="tui-btn" onclick={selectRootFolder}>
              <span class="glyph">{GLYPHS.folder}</span> Browse
            </button>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="section-head">
          <span class="glyph">{GLYPHS.cubes}</span>Profiles
        </div>
        <div class="section-body">
          <button
            type="button"
            class="check-row"
            role="checkbox"
            aria-checked={settings.automatic_profiles}
            onclick={() =>
              (settings.automatic_profiles = !settings.automatic_profiles)}
          >
            <span class="tui-check" class:on={settings.automatic_profiles}>
              {#if settings.automatic_profiles}
                <span class="glyph">{GLYPHS.check}</span>
              {/if}
            </span>
            <span class="check-text">
              <span class="check-title">Automatic profiles</span>
              <span class="check-hint">
                Create profiles from your mods folder structure.
              </span>
            </span>
          </button>
        </div>
      </section>

      <section class="section">
        <div class="section-head">
          <span class="glyph">{GLYPHS.bolt}</span>Reset
        </div>
        <div class="section-body">
          <div class="field-row">
            <div class="reset-copy">
              <div class="check-title">Reset ACMP</div>
              <div class="check-hint">
                Delete all profiles, mods and settings. This cannot be undone.
              </div>
            </div>
            <button
              type="button"
              class="tui-btn tui-btn-danger"
              onclick={() => (resetDialogOpen = true)}
            >
              <span class="glyph">{GLYPHS.trash}</span> Reset ACMP
            </button>
          </div>
        </div>
      </section>
    </div>
  </div>

  <Dialog.Root bind:open={resetDialogOpen}>
    <Dialog.Content class="w-[460px]" showCloseButton={true}>
      <div class="tui-dialog-bar">
        <span class="glyph">{GLYPHS.bolt}</span>
        <Dialog.Title>Reset ACMP</Dialog.Title>
      </div>
      <Dialog.Description class="tui-dialog-copy">
        <b>&gt;</b>Delete all profiles, mods and settings. This cannot be undone.
      </Dialog.Description>
      <div class="tui-dialog-foot">
        <button
          type="button"
          class="tui-btn"
          onclick={() => (resetDialogOpen = false)}
        >
          Cancel
        </button>
        <button
          type="button"
          class="tui-btn tui-btn-danger"
          disabled={resetting}
          onclick={resetApp}
        >
          Reset
        </button>
      </div>
    </Dialog.Content>
  </Dialog.Root>
</Shell>

<style>
  .status-msg {
    color: #a8b2b9;
    font-size: 12.5px;
    white-space: nowrap;
  }

  .status-msg.error {
    color: var(--red-hi);
  }

  .settings-scroll {
    flex: 1;
    min-height: 0;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    overflow-y: auto;
  }

  .section {
    flex: none;
    background: var(--panel);
    border: 1px solid #242c33;
  }

  .section-head {
    height: 26px;
    padding: 0 10px;
    display: flex;
    align-items: center;
    gap: 6px;
    background: #0b0f12;
    border-bottom: 1px solid #1e272e;
    color: #d8dee2;
    font-size: 12.5px;
    font-weight: 700;
  }

  .section-head .glyph {
    color: var(--red-hi);
    font-size: 12px;
    font-weight: 400;
  }

  .section-body {
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .field-row {
    display: grid;
    grid-template-columns: 180px 1fr auto;
    align-items: center;
    gap: 10px;
  }

  .field-label {
    color: #929da5;
    font-size: 13px;
  }

  .check-row {
    align-self: flex-start;
    display: flex;
    align-items: flex-start;
    gap: 9px;
    color: #d8dee2;
    text-align: left;
  }

  .check-row .tui-check {
    margin-top: 2px;
  }

  .check-text,
  .reset-copy {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .reset-copy {
    grid-column: 1 / 3;
  }

  .check-title {
    color: #e3e7e6;
    font-size: 13px;
    font-weight: 700;
  }

  .check-hint {
    color: #76828a;
    font-size: 12px;
  }
</style>
