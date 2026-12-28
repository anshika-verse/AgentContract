import type { NavTab, UiPreferences } from "../types/domain";

const PREFS_KEY = "agentcontract.ui.prefs.v1";

const VALID_TABS: ReadonlySet<NavTab> = new Set<NavTab>([
  "overview",
  "rfp",
  "providers",
  "proposals",
  "agreement",
  "inspector",
  "activity",
  "settings",
]);

const DEFAULT_PREFS: UiPreferences = {
  activeTab: "overview",
  showFictionalNotice: true,
};

/**
 * Reads non-sensitive UI preferences from localStorage only.
 * Credentials and RFP session history are never stored here.
 */
export function loadUiPreferences(): UiPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<UiPreferences>;
    return {
      activeTab:
        parsed.activeTab && VALID_TABS.has(parsed.activeTab)
          ? parsed.activeTab
          : DEFAULT_PREFS.activeTab,
      showFictionalNotice:
        typeof parsed.showFictionalNotice === "boolean"
          ? parsed.showFictionalNotice
          : DEFAULT_PREFS.showFictionalNotice,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function saveUiPreferences(prefs: UiPreferences): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Non-fatal: ignore quota/private-mode storage errors for UI preferences.
  }
}
