import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { architecture } from "./eslint/architecture.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.ts", "src/**/*.tsx"],
    plugins: { architecture },
    rules: { "architecture/boundaries": "error", "architecture/ui-contract": "error" },
  },
  {
    files: ["src/app/**/*.tsx", "src/modules/**/*.tsx", "src/ui/**/*.tsx"],
    ignores: ["src/ui/theme/**"],
    rules: { "architecture/configured-copy": "error" },
  },
  {
    files: ["src/modules/**/*.tsx"],
    rules: {
      "no-restricted-syntax": ["error",
        { selector: "JSXOpeningElement[name.name='div']", message: "Use Astryx layout primitives and semantic elements in feature UI." },
        { selector: "JSXAttribute[name.name='style']", message: "Define layout and styling with design-system tokens in shared CSS." },
        { selector: "JSXOpeningElement[name.name=/^(button|input|select|textarea)$/]", message: "Use the shared design-system control so focus, labels and disabled states stay consistent." },
      ],
      "no-restricted-imports": ["error", { paths: [
        { name: "@/lib/api", message: "Import the client from its owning feature module." },
        { name: "@/components/ui/button", message: "Use the Astryx Button contract." },
      ] }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
