# Dostudy shared web design system

This directory owns reusable web primitives, controls, typography and compositions. Product routes consume these APIs; they do not recreate buttons, dialogs or navigation. Astryx supplies the seven official palettes, type roles and native shape roles. Radix supplies interaction primitives. Neither needs a StyleX compiler in this application.

## Source and ownership

The owner authorized importing the reusable system from `Vritti/dashboard/src/design-system`. `provenance.json` records original source hashes, not hashes of the adapted Dostudy files. The Vritti source remains unchanged. Its proprietary license must not be represented as an MIT license. Publication/license review remains a separate unfinished task. Stack also retains its upstream Astryx attribution; preserve third-party notices when publishing.

Adaptations include semantic Astryx aliases, product-independent copy, field accessibility associations, router adapters, CSS layering, viewport shell behavior and the appearance picker. The Vritti demonstration catalog and workforce identity are not product features here.

## Boundaries

- `components/`, `controls/`, `layout/`, `typography/`: shared typed primitives.
- `patterns/`: reusable navigation, chat and table compositions.
- `Action.tsx`, `Surface.tsx`: adapters for existing product-facing action/surface APIs.
- `Brand.tsx`: configured wordmark; identity comes from `src/config/product.ts`.
- `src/ui/theme/`: official built theme registry, SSR preference integration and appearance settings.
- `src/ui/study-patterns.tsx`: product-specific page compositions.

Shared components do not import feature modules, routes, database code or auth. ESLint enforces this boundary. UI literals belong to `src/config/copy.ts`; configuration values and source content remain typed data, not editable UI copy.

## Token and CSS contract

`tokens.css` owns shared semantic aliases and layout scales. Colours resolve to the active Astryx palette. Theme-default radii resolve to Astryx inner/element/container/page roles. Explicit Sharp or Rounded preferences override those roles consistently. Fonts follow the selected theme, while the wordmark has its own Figtree identity.

Radius aliases are re-evaluated at every Astryx theme scope. Explicit shape overrides apply to the root and nested theme wrappers, since inherited root tokens alone cannot override a wrapper's native declarations. Register radius utilities only in this token contract; a second legacy Tailwind radius mapping would separate control corners from the shell.

Component CSS is in `@layer components`; product composition can override it without specificity escalation. Responsive visibility belongs on a wrapper rather than a button carrying a conflicting display utility. Do not introduce global `!important` patches.

Run `npm run tokens:generate` after token changes. Generated TypeScript preserves CSS references rather than converting them into NaN/null. `npm run tokens:check` rejects drift and runs before builds.

## Workspace behavior

All layouts have a distinct themed header, sidebar and main viewport. Classic (`flat` in existing cookies) uses continuous divided chrome and flush content. Inset frames the main canvas inside that chrome. Floating separates header, navigation and content into panels. Desktop-specific compositions simplify to a single content viewport and drawer on mobile.

The sidebar retains real links and tooltips in collapsed mode. Five primary destinations are Overview, Library, Documents, Chat and Study tools. Settings and the outlined icon toggle sit at the bottom; there is no redundant account name/tagline or Privacy link. Placement is configured explicitly. Desktop has no header hamburger. The mobile menu remains in the header. Navigation and content scroll independently only when necessary; very short windows allow the entire sidebar to scroll so no destinations become inaccessible.

Appearance axes are palette, light/dark mode, workspace composition, corners, density and dashboard grid/list. Valid values and defaults live in `src/config/appearance.ts`. SSR and client use the same whitelist; cookies restore attributes before hydration. Gothic remains dark-only. Coarse-pointer/mobile controls retain comfortable touch sizes.

Compact/Comfortable/Spacious density changes header height (56/64/72px at the default root size), expanded sidebar width (208/240/272px), collapsed width (64/72/80px), desktop rows (36/40/44px), gaps, panel gutters and control sizing. These are semantic density roles, not mutations of the primitive spacing scale or an icon-only zoom. Header width remains responsive to the viewport.

Inset frames use the larger page radius; cards and controls use smaller container/element roles. Inset does not silently change the shape preference. Classic uses divided, flush chrome; Floating detaches the panels.

Home `/` introduces the product; `/explore` serves the public catalog. Protected `/library` and `/library/[university]/[subject]` reuse catalog/reader components without public chrome or nested main landmarks. Dashboard cards, breadcrumbs and workspace branding preserve that workspace context. `/tools` groups the existing six AI tools. Privacy remains accessible through legal/account information, not as a study destination.

## Verification and limits

`npm run check` checks generated tokens, TypeScript, strict lint, domain contracts and architecture enforcement. `npm run build` checks the production compilation. The development-only `/design-system-preview` renders actual shared components and cannot serve as proof of authenticated workflows; it returns not-found in production.

The old browser fixture files predate this migration and are not current visual evidence. Latest browser automation is blocked by a host kernel-assets error. HTTP/SSR checks verify emitted preferences, links and styles, not computed layout, visual contrast, keyboard behavior or real account flows. Those require a working browser and a signed-in QA session.
