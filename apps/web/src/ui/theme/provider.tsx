"use client";
import { copy } from "@/config/copy";


import { createContext, useContext, useEffect, useState } from "react";
import { Theme } from "@astryxdesign/core/theme";
import { builtThemes } from "./registry";
import { effectiveThemeMode, type ThemeMode, type ThemeName } from "./preferences";
import { appearanceCookies, defaultAppearance, defaultTheme, parseAppearance, type AppearancePreferences } from "@/config/appearance";

const ModeContext = createContext<{
  mode: ThemeMode; preferredMode: ThemeMode; themeName: ThemeName;
  setMode: (mode: ThemeMode) => void; setThemeName: (name: ThemeName) => void;
  appearance: AppearancePreferences;
  setAppearance: (changes: Partial<AppearancePreferences>) => void;
  resetAppearance: () => void;
} | null>(null);

export function useDesignSystemMode() {
  const value = useContext(ModeContext);
  if (!value) throw new Error(copy.providerThemeControlsRequireDesignSystemProvider);
  return value;
}

export function DesignSystemProvider({ children, initialMode, initialTheme, initialAppearance = defaultAppearance }: {
  children: React.ReactNode; initialMode: ThemeMode; initialTheme: ThemeName; initialAppearance?: AppearancePreferences;
}) {
  const [preferredMode, setMode] = useState(initialMode);
  const [themeName, setThemeName] = useState(initialTheme);
  const [appearance, updateAppearance] = useState<AppearancePreferences>(() => parseAppearance(initialAppearance));
  const setAppearance = (changes: Partial<AppearancePreferences>) => updateAppearance((current) => parseAppearance({ ...current, ...changes }));
  const resetAppearance = () => { setThemeName(defaultTheme.palette); setMode(defaultTheme.mode); updateAppearance({ ...defaultAppearance }); };
  const mode = effectiveThemeMode(themeName, preferredMode);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", mode === "dark");
    const attributes = `Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    document.cookie = `app-theme=${preferredMode}; ${attributes}`;
    document.cookie = `app-palette=${themeName}; ${attributes}`;
    document.documentElement.dataset.layout = appearance.workspace;
    document.documentElement.dataset.shape = appearance.shape;
    document.documentElement.dataset.density = appearance.density;
    document.documentElement.dataset.dashboard = appearance.dashboard;
    for (const [axis, cookie] of Object.entries(appearanceCookies)) {
      document.cookie = `${cookie}=${appearance[axis as keyof AppearancePreferences]}; ${attributes}`;
    }
  }, [mode, preferredMode, themeName, appearance]);
  return <ModeContext.Provider value={{ mode, preferredMode, themeName, setMode, setThemeName, appearance, setAppearance, resetAppearance }}><Theme theme={builtThemes[themeName]} mode={mode}>
    {children}
  </Theme></ModeContext.Provider>;
}
