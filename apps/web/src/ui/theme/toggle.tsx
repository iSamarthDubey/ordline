"use client";

import { Moon, Sun } from "lucide-react";
import { Action } from "@/design-system/Action";
import { copy } from "@/config/copy";
import { useDesignSystemMode } from "./provider";

export function ThemeToggle({ className }: { className?: string }) {
  const { mode, setMode } = useDesignSystemMode();
  return (
    <Action
      variant="ghost"
      className={className}
      iconOnly
      icon={mode === "dark" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
      label={mode === "dark" ? copy.themeToggleLightMode : copy.themeToggleDarkMode}
      onClick={() => setMode(mode === "dark" ? "light" : "dark")}
    />
  );
}
