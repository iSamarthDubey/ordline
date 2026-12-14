import { readFile, readdir } from "node:fs/promises";
import { dirname, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";
import { designSystemPolicy } from "../eslint/design-system-policy.mjs";

const source = resolve(dirname(fileURLToPath(import.meta.url)), "../src");
async function cssFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  return (await Promise.all(entries.map((entry) => entry.isDirectory() ? cssFiles(resolve(directory, entry.name))
    : entry.name.endsWith(".css") ? [resolve(directory, entry.name)] : []))).flat();
}
const failures: string[] = [];
let checked = 0;
for (const file of await cssFiles(source)) {
  const name = relative(source, file).replaceAll("\\", "/");
  if (![...designSystemPolicy.productRoots, designSystemPolicy.sharedRoot].some((root) => name.startsWith(root))) continue;
  if (designSystemPolicy.literalColorOwners.includes(name)) continue;
  const css = postcss.parse(await readFile(file, "utf8"), { from: file });
  checked += 1;
  css.walkDecls((declaration) => {
    const location = `${name}:${declaration.source?.start?.line ?? 1}`;
    if (declaration.important) failures.push(`${location} !important bypasses component ownership.`);
    if (/#(?:[\da-f]{3,8})\b|\b(?:rgba?|hsla?|oklch|oklab|color)\(/i.test(declaration.value)
      || /^(?:white|black)$/i.test(declaration.value.trim())) {
      failures.push(`${location} ${declaration.prop} must use a semantic color token; literal colors belong in tokens.css.`);
    }
  });
}
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else console.log(`Design-system CSS contract passed (${checked} owned stylesheets). JSX/import rules run through ESLint.`);
