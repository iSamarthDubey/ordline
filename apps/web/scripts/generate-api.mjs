import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import openapiTS, { astToString } from "openapi-typescript";
import { browserSchemaOptions, schemaExportMaxBuffer } from "./openapi-options.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const apiDir = resolve(root, "../api");
const python =
  process.env.API_PYTHON ??
  [
    resolve(apiDir, ".venv/Scripts/python.exe"),
    resolve(apiDir, ".venv/bin/python"),
    resolve(root, "../../../backend/.venv/Scripts/python.exe"),
  ].find((candidate) => existsSync(candidate));

if (!python) {
  throw new Error("Python environment not found for apps/api OpenAPI export.");
}

const exported = spawnSync(
  python,
  ["-c", "import json; from src.main import app; print(json.dumps(app.openapi()))"],
  { cwd: apiDir, encoding: "utf8", maxBuffer: schemaExportMaxBuffer },
);

if (exported.status !== 0) {
  throw new Error(`apps/api OpenAPI export failed: ${exported.stderr}`);
}

const schema = JSON.parse(exported.stdout);
const generated =
  "/**\n * Generated from apps/api OpenAPI. Do not edit manually.\n */\n\n" +
  astToString(await openapiTS(schema, browserSchemaOptions));

const destination = resolve(root, "src/types/generated/api.d.ts");
mkdirSync(dirname(destination), { recursive: true });

if (process.argv.includes("--check")) {
  if (!existsSync(destination) || readFileSync(destination, "utf8").replaceAll("\r\n", "\n") !== generated) {
    throw new Error("apps/api contracts drifted. Run npm run generate:api.");
  }
  console.log("API OpenAPI contracts match apps/api.");
} else {
  writeFileSync(destination, generated, "utf8");
  console.log(`Generated ${destination}`);
}
