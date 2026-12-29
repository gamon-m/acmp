export type Page = "profiles" | "mods" | "settings";

export interface Hint {
  keys: string;
  label: string;
  icon?: string;
}

export const shellState = $state({
  profileCount: 0,
  activeProfiles: 0,
  dataVersion: 0,
});
