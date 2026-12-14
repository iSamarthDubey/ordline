/** Public product identity. Safe for SSR and browser bundles; never put secrets here. */
export const product = Object.freeze({
  name: process.env.NEXT_PUBLIC_APP_NAME || "Ordline",
  wordmark: process.env.NEXT_PUBLIC_APP_WORDMARK || "ORDLINE",
  tagline: "Applied AI for compliance teams",
  description:
    "Forward-deployed AI agents that automate month-end operations inside your existing systems.",
  locale: "en",
});

export function pageTitle(title: string): string {
  return `${title} | ${product.name}`;
}
