import path from "node:path";
import { designSystemPolicy, presentationViolations } from "./design-system-policy.mjs";

const featureImports = {
  workbench: [],
};
const textAttributes = new Set(["label", "title", "description", "eyebrow", "placeholder", "alt", "aria-label", "cancelLabel", "actionLabel", "confirmLabel"]);

export const architecture = {
  rules: {
    boundaries: {
      meta: { type: "problem", schema: [], messages: { boundary: "{{message}}" } },
      create(context) {
        const filename = path.resolve(context.filename).replaceAll("\\", "/");
        const from = filename.split("/src/")[1] ?? "";
        function check(node, value) {
          if (typeof value !== "string") return;
          const target = value.startsWith("@/") ? value.slice(2) : value.startsWith(".")
            ? path.posix.normalize(path.posix.join(path.posix.dirname(from), value)).replace(/\.(tsx?|mts)$/, "") : null;
          const fail = (message) => context.report({ node, messageId: "boundary", data: { message } });
          if (target) {
            if (designSystemPolicy.productRoots.some((root) => from.startsWith(root)) && target.startsWith("components/") && !designSystemPolicy.legacyBridges.includes(target)) {
              fail("Product UI must use the owned design system. Only the documented Markdown renderer bridge remains supported.");
            }
            const feature = from.match(/^modules\/([^/]+)\//)?.[1];
            const destination = target.match(/^modules\/([^/]+)\/(.+)$/);
            if (feature && target.startsWith("app/")) fail("Features cannot import application routes/composition.");
            if (from.startsWith("platform/") && target.startsWith("modules/") && from !== "platform/db/schema.ts") {
              fail("Platform infrastructure cannot import features; compose feature schemas only in platform/db/schema.ts.");
            }
            if (from.startsWith("design-system/") && /^(modules|app)\//.test(target)) fail("Shared design-system code cannot depend on product features or routes.");
            if (from.startsWith("design-system/") && (target.startsWith("platform/") || target.endsWith(".server"))) fail("Shared browser components cannot import server infrastructure.");
            if (from.startsWith("config/") && !target.startsWith("config/")) fail("Public configuration cannot import runtime infrastructure or product features.");
            if (feature && destination && feature !== destination[1] && !(featureImports[feature] ?? []).includes(`${destination[1]}/${destination[2]}`)) {
              fail("Cross-feature imports must use the explicitly documented module contract. Add an ADR before expanding dependencies.");
            }
            if (from.startsWith("app/") && target.startsWith("platform/db/")) fail("Routes compose feature operations; persistence belongs in the owning feature.");
            if (feature && target === "platform/db/schema" && feature !== "billing") fail("Import tables from their owning feature schema, not the composition registry.");
          }
          if (/^(modules|app|ui)\//.test(from) && !from.startsWith("ui/theme/") && value.startsWith("@astryxdesign/core/")) {
            fail("Product UI uses the shared local design system; Astryx is a theme implementation detail.");
          }
          if (from.startsWith("modules/") && ["@/lib/api", "@/lib/auth", "@/lib/db"].includes(value)) fail("Use the owning feature/platform API instead of a legacy facade.");
        }
        return {
          ImportDeclaration(node) { check(node, node.source.value); },
          ExportNamedDeclaration(node) { if (node.source) check(node, node.source.value); },
          ExportAllDeclaration(node) { check(node, node.source.value); },
          ImportExpression(node) { check(node, node.source.value); },
          CallExpression(node) { if (node.callee.name === "require") check(node, node.arguments[0]?.value); },
        };
      },
    },
    "ui-contract": {
      meta: { type: "problem", schema: [], messages: { ui: "{{message}}" } },
      create(context) {
        const from = path.resolve(context.filename).replaceAll("\\", "/").split("/src/")[1] ?? "";
        const product = designSystemPolicy.productRoots.some((root) => from.startsWith(root));
        const shared = from.startsWith(designSystemPolicy.sharedRoot);
        if (!product && !shared) return {};
        const fail = (node, message) => context.report({ node, messageId: "ui", data: { message } });
        const check = (node, text) => {
          for (const violation of presentationViolations(text, shared)) fail(node, violation === "literal-color"
            ? "Use semantic theme colors; literal palette utilities bypass the active theme."
            : "Use layout/control tokens or a shared component variant instead of arbitrary dimensions in product UI.");
        };
        return {
          JSXOpeningElement(node) {
            if (product && node.name.type === "JSXIdentifier" && designSystemPolicy.nativePrimitives.includes(node.name.name)) {
              fail(node, "Use the shared layout, typography or control primitive; implement missing primitives in design-system first.");
            }
          },
          JSXAttribute(node) {
            if (product && node.name.name === "style") fail(node, "Product presentation belongs in semantic token CSS or shared component variants, not inline styles.");
          },
          Literal(node) { if (typeof node.value === "string") check(node, node.value); },
          TemplateElement(node) { check(node, node.value.raw); },
        };
      },
    },
    "configured-copy": {
      meta: { type: "problem", schema: [], messages: { copy: "Move editable interface copy to src/config/copy.ts (identity belongs in product.ts)." } },
      create(context) {
        return {
          JSXText(node) { if (/[a-zA-Z]/.test(node.value)) context.report({ node, messageId: "copy" }); },
          JSXAttribute(node) {
            if (textAttributes.has(node.name.name) && node.value?.type === "Literal" && typeof node.value.value === "string" && /[a-zA-Z]/.test(node.value.value)) {
              context.report({ node, messageId: "copy" });
            }
          },
        };
      },
    },
  },
};
