"use client";
import type { ReactNode } from "react";
import { TooltipProvider } from "./components/Tooltip";
import { DesignSystemProvider } from "@/ui/theme/provider";
import type { ThemeMode, ThemeName } from "@/ui/theme/preferences";
import type { AppearancePreferences } from "@/config/appearance";

export function Provider({ children, initialMode, initialTheme, initialAppearance }: {
  children: ReactNode; initialMode: ThemeMode; initialTheme: ThemeName; initialAppearance?: AppearancePreferences;
}) {
  return <DesignSystemProvider initialMode={initialMode} initialTheme={initialTheme} initialAppearance={initialAppearance}>
    <TooltipProvider>{children}</TooltipProvider>
  </DesignSystemProvider>;
}
