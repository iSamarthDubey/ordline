export const defaultTheme = { palette: "stone", mode: "light" } as const;

export const defaultAppearance = {
  workspace: "inset",
  shape: "theme",
  density: "compact",
  dashboard: "cards",
} as const;

export type WorkspaceLayout = "flat" | "inset" | "floating";
export type ShapePreference = "theme" | "sharp" | "rounded";
export type DensityPreference = "compact" | "spacious";

export type AppearancePreferences = {
  workspace: WorkspaceLayout;
  shape: ShapePreference;
  density: DensityPreference;
  dashboard: "cards";
};

export const appearanceCookies = {
  workspace: "app-layout",
  shape: "app-shape",
  density: "app-density",
  dashboard: "app-dashboard",
} as const;

const WORKSPACES = new Set<WorkspaceLayout>(["flat", "inset", "floating"]);
const SHAPES = new Set<ShapePreference>(["theme", "sharp", "rounded"]);
const DENSITIES = new Set<DensityPreference>(["compact", "spacious"]);

/** Parse persisted Stone appearance preferences safely for SSR and client hydration. */
export function parseAppearance(
  input?: Partial<Record<keyof AppearancePreferences, unknown>>,
): AppearancePreferences {
  const workspace =
    typeof input?.workspace === "string" && WORKSPACES.has(input.workspace as WorkspaceLayout)
      ? (input.workspace as WorkspaceLayout)
      : defaultAppearance.workspace;
  const shape =
    typeof input?.shape === "string" && SHAPES.has(input.shape as ShapePreference)
      ? (input.shape as ShapePreference)
      : defaultAppearance.shape;
  const density =
    typeof input?.density === "string" && DENSITIES.has(input.density as DensityPreference)
      ? (input.density as DensityPreference)
      : defaultAppearance.density;
  return {
    workspace,
    shape,
    density,
    dashboard: defaultAppearance.dashboard,
  };
}
