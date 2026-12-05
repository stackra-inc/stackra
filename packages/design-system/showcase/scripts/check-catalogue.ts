/**
 * Stackra file contract:
 * Purpose: `node packages/design-system/showcase/scripts/check-catalogue.ts [--registry <dir>]`, the catalogue check
 *          (STA-3297) that `pnpm validate` runs in CI: prints every hole `checkCatalogue` finds in the registry and the
 *          catalogue shipped in @stackra/ui, and exits 1 when there is one. `--registry` points the check at another
 *          folder of entry files (a throwaway copy with one entry removed proves the check fails).
 * Boundary: reads files only, writes nothing; no TypeScript compiler, so it runs in seconds. That the shipped catalogue
 *           matches the props files is `gen --check`'s job, which `pnpm validate` runs beside it.
 * Runtime: node
 * Governing contract: STA-3297 (a catalogue check that CI runs).
 */
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { checkCatalogue } from "./check-catalogue.function.ts";
import { readCatalogueInput } from "./read-catalogue-input.function.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const flag = process.argv.indexOf("--registry");
const registry = flag === -1 ? undefined : process.argv[flag + 1];
if (flag !== -1 && !registry) {
  console.error("--registry needs a folder of registry entry files");
  process.exit(2);
}

const input = await readCatalogueInput(root, registry ? resolve(registry) : undefined);
const { errors, notes } = checkCatalogue(input);
for (const note of notes) console.log(`note: ${note}`);
for (const error of errors) console.error(`error: ${error}`);
if (errors.length > 0) {
  console.error(`catalogue check: ${errors.length} error(s)`);
  process.exit(1);
}
console.log(
  `catalogue check: ${input.entries.length} entries, ${input.docs.length} API docs, ` +
    `${input.folders.react.length + input.folders.native.length} component folders; no holes`,
);
