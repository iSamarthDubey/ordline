import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const source = new URL("../src/design-system/tokens.css", import.meta.url);
const target = new URL("../src/design-system/tokens.generated.ts", import.meta.url);
const css = readFileSync(source, "utf8");
function readBlock(selector) {
  const block = css.match(new RegExp(`${selector}\\s*\\{([\\s\\S]*?)\\}`))?.[1];
  if (!block) throw new Error(`Missing token block: ${selector}`);
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)]
    .map(([, name, value]) => [name, value.trim()]));
}
const light = readBlock(":root");
const dark = { ...light, ...readBlock("\\.dark") };
function pick(tokens, prefix, names) {
  return Object.fromEntries(Object.entries(names).map(([alias, name]) => {
    const value = tokens[`${prefix}-${name}`];
    if (!value) throw new Error(`Missing token: ${prefix}-${name}`);
    return [alias, value];
  }));
}
const names = (values) => Object.fromEntries(values.map((name) => [name, name]));
const exports = {
  brand: pick(light, "brand", names([50, 100, 200, 300, 400, 500, 600, 700, 800, 900])),
  brandDark: pick(dark, "brand", names([50, 100, 200, 300, 400, 500, 600, 700, 800, 900])),
};
const groups = {
  surface: names(["page", "card", "elevated", "inset", "hover", "glass"]),
  text: { primary: "1", secondary: "2", tertiary: "3", quaternary: "4" },
  edge: names(["subtle", "default", "strong"]),
  status: Object.fromEntries(["success", "warning", "danger", "info"].flatMap((name) =>
    [[name, name], [`${name}Bg`, `${name}-bg`], [`${name}Text`, `${name}-text`]])),
  shadow: { xs: "xs", card: "card", cardHover: "card-hover", elevated: "elevated", brandGlow: "brand-glow" },
};
for (const [group, aliases] of Object.entries(groups)) {
  exports[group] = pick(light, group, aliases);
  exports[`${group}Dark`] = pick(dark, group, aliases);
}
for (const [group, prefix, values] of [
  ["spacing", "space", [0, 1, 2, 3, 4, 5, 6, 8, 10, 12]],
  ["radius", "radius", ["xs", "sm", "md", "lg", "xl", "2xl", "full"]],
]) {
  exports[group] = Object.fromEntries(Object.entries(pick(light, prefix, names(values)))
    .map(([name, value]) => [name, /^-?[\d.]+px$|^0$/.test(value) ? Number.parseFloat(value) : value]));
}
const numericOrToken = (value) => Number.isFinite(Number(value)) ? Number(value) : value;
const roles = { display: "display", h1: "h1", h2: "h2", h3: "h3", body: "body",
  bodySm: "body-sm", caption: "caption", label: "label", micro: "micro" };
exports.type = Object.fromEntries(Object.entries(roles).map(([role, name]) => {
  const values = pick(light, "type", { size: name, weight: `${name}-weight`,
    lineHeight: `${name}-leading`, letterSpacing: `${name}-tracking` });
  return [role, { ...values, weight: numericOrToken(values.weight), lineHeight: numericOrToken(values.lineHeight) }];
}));
exports.breakpoints = pick(light, "breakpoint", names(["sm", "lg", "xl"]));
exports.container = pick(light, "container", names(["readable", "content", "wide"]));
exports.control = pick(light, "control-height", names(["xs", "sm", "md", "lg"]));
exports.motion = pick(light, "motion", names(["fast", "normal"]));
exports.layer = pick(light, "z", names(["dropdown", "dialog", "tooltip"]));
exports.tokenNames = Object.keys(light);
// SVG/chart consumers follow the active CSS theme rather than a fixed light palette.
exports.chart = {
  colors: ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"],
  primary: "var(--chart-1)", secondary: "var(--chart-2)", tertiary: "var(--chart-3)",
  quaternary: "var(--chart-4)", quinary: "var(--chart-5)",
};
const output = "// Generated from tokens.css. Run npm run tokens:generate; do not edit.\n\n" +
  Object.entries(exports).map(([name, value]) =>
    `export const ${name} = ${JSON.stringify(value, null, 2)} as const;\n`).join("\n");
// Only approved token values produce layout classes; responsive queries share the token source.
const utilities = [
  ...Object.keys(exports.spacing).flatMap((step) => [
    [`gap_${step}`, `gap: var(--space-${step})`],
    [`padding_${step}`, `padding: var(--space-${step})`],
    [`paddingInline_${step}`, `padding-inline: var(--space-${step})`],
    [`paddingBlock_${step}`, `padding-block: var(--space-${step})`],
  ]),
  ...Array.from({ length: 12 }, (_, i) => [`columns_${i + 1}`, `grid-template-columns: repeat(${i + 1}, minmax(0, 1fr))`]),
];
let utilityCSS = "/* Generated from tokens.css; do not edit. */\n@layer components {\n";
for (const [name, declaration] of utilities) utilityCSS += `.${name} { ${declaration}; }\n`;
for (const [breakpoint, width] of Object.entries(exports.breakpoints)) {
  utilityCSS += `\n@media (min-width: ${width}) {\n`;
  for (const [name, declaration] of utilities) utilityCSS += `  .${breakpoint}_${name} { ${declaration}; }\n`;
  utilityCSS += "}\n";
}
utilityCSS += "}\n";
const outputs = [[target, output], [new URL("../src/design-system/layout/utilities.generated.module.css", import.meta.url), utilityCSS]];
for (const [path, content] of outputs) {
  if (process.argv.includes("--check")) {
    if (readFileSync(path, "utf8").replace(/\r\n/g, "\n") !== content) throw new Error("Design foundations are stale. Run npm run tokens:generate.");
  } else {
    writeFileSync(path, content);
    console.log(`Generated ${fileURLToPath(path)}`);
  }
}
if (process.argv.includes("--check")) console.log("Design foundations match their CSS source.");
