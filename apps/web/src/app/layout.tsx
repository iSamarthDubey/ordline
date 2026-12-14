import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Toaster } from "sonner";
import { appearanceCookies, parseAppearance } from "@/config/appearance";
import { product } from "@/config/product";
import { Provider as ThemeProvider } from "@/design-system/Provider";
import { QueryProvider } from "@/modules/workbench/QueryProvider";
import { effectiveThemeMode, parseThemeMode, parseThemeName } from "@/ui/theme/preferences";
import "./globals.css";

export const metadata: Metadata = {
  title: `${product.name} | ${product.tagline}`,
  description: product.description,
  icons: { icon: "/favicon.svg" },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const preferences = await cookies();
  const initialMode = parseThemeMode(preferences.get("app-theme")?.value);
  const initialTheme = parseThemeName(preferences.get("app-palette")?.value);
  const mode = effectiveThemeMode(initialTheme, initialMode);
  const initialAppearance = parseAppearance({
    workspace: preferences.get(appearanceCookies.workspace)?.value,
    shape: preferences.get(appearanceCookies.shape)?.value,
    density: preferences.get(appearanceCookies.density)?.value,
    dashboard: preferences.get(appearanceCookies.dashboard)?.value,
  });

  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-theme={mode}
      data-astryx-theme={initialTheme}
      data-layout={initialAppearance.workspace}
      data-shape={initialAppearance.shape}
      data-density={initialAppearance.density}
      data-dashboard={initialAppearance.dashboard}
      className={`antialiased${mode === "dark" ? " dark" : ""}`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <ThemeProvider
          initialMode={initialMode}
          initialTheme={initialTheme}
          initialAppearance={initialAppearance}
        >
          <QueryProvider>
            {children}
            <Toaster position="bottom-right" />
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
