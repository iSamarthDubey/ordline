export const defaultTheme = { palette: "stone", mode: "light" } as const;

export const defaultAppearance = {
  workspace: "flat",
  shape: "theme",
  density: "compact",
  dashboard: "cards",
} as const;

export type AppearancePreferences = typeof defaultAppearance;

export const appearanceCookies = {
  workspace: "app-layout",
  shape: "app-shape",
  density: "app-density",
  dashboard: "app-dashboard",
} as const;

/** Fixed Stone composition across SSR and client hydration. */
export function parseAppearance(
  _input?: Partial<Record<keyof AppearancePreferences, unknown>>,
): AppearancePreferences {
  void _input;
  return defaultAppearance;
}
