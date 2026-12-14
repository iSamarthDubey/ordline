import { stoneTheme } from "@astryxdesign/theme-stone/built";
import type { DefinedTheme } from "@astryxdesign/core/theme";
import type { ThemeName } from "./preferences";

export const builtThemes = { stone: stoneTheme } satisfies Record<ThemeName, DefinedTheme>;
