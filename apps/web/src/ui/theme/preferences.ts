import { copy } from "@/config/copy";
import { defaultTheme } from "@/config/appearance";

export const themeOptions = [
  { name: "stone", label: copy.appearanceSettingsAppearance, description: copy.appearanceSettingsSubtitle, darkOnly: false },
] as const;

export type ThemeName = (typeof themeOptions)[number]["name"];
export type ThemeMode = "light" | "dark";

export function parseThemeName(_value?: string): ThemeName {
  void _value;
  return defaultTheme.palette;
}

export function parseThemeMode(value: string | undefined): ThemeMode {
  return value === "light" || value === "dark" ? value : defaultTheme.mode;
}

export function effectiveThemeMode(_name: ThemeName, preferredMode: ThemeMode): ThemeMode {
  return preferredMode;
}
