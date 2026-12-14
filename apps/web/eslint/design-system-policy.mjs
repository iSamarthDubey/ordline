/** Shared policy consumed by ESLint and the CSS verification command. */
export const designSystemPolicy = {
  productRoots: ["app/", "modules/", "ui/"],
  sharedRoot: "design-system/",
  nativePrimitives: ["div", "button", "input", "select", "textarea", "dialog", "h1", "h2", "h3", "h4", "h5", "h6"],
  legacyBridges: ["components/ui/markdown-renderer"],
  literalColorOwners: ["design-system/tokens.css"],
};

export function presentationViolations(value, shared = false) {
  const violations = [];
  if (/(?:^|[\s:"'`])(?:[\w-]+:)*(?:bg|text|border|ring|fill|stroke|outline|shadow)-(?:white|black|(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-\d{2,3})(?=$|[\s/"'`])/m.test(value)
    || /\[(?:#(?:[\da-f]{3,8})\b|(?:rgb|hsl|oklch|color)\()/i.test(value)) violations.push("literal-color");
  if (!shared && /\[-?\d+(?:\.\d+)?(?:px|rem|em|vh|vw|dvh|dvw)\]/i.test(value)) violations.push("literal-dimension");
  return violations;
}
