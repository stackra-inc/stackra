/**
 * Stackra file contract:
 * Purpose: build config of @stackra/cli: one tsdown entry, the `stackra` binary (`dist/stackra.mjs`, the package.json
 *          `bin`), and core's `tools/scaffold/templates` copied to `dist/scaffold-templates` so `stackra new` renders
 *          its template kinds in any repository (STA-1954), and core's upgrade notes
 *          (`apps/docs/src/docs/customers/upgrading`) copied to `dist/upgrade-notes`, so `stackra upgrade` and
 *          `stackra upgrade-notes` print them in an app (STA-145). The package has no code entry: nothing imports it, it is run.
 *          After the copy, each template's `package.json` is renamed `package.json.tmpl` (STA-3711): a nested
 *          `package.json` in the tarball carries `exports` and `imports` that Node.js ignores there, and the release
 *          gate's publint refuses it (NESTED_PACKAGE_JSON_FIELD_IGNORED, 0.36.0). `scaffold` writes it back as
 *          `package.json`.
 * Boundary: build configuration only; spreads gen's `./.stackra/tsdown.config` and lays this package's own entries
 *           (the barrels package.json `exports` names) and options over it, so gen keeps this file (ADR 0295
 *           decision 5; STA-1306, STA-1299). Before gen has run the package's own config builds alone. Writes only
 *           under its own `dist`.
 * Runtime: node
 * Governing contract: ADR 0025 (build output); ADR 0083 (the `stackra` binary); ADR 0126 (scaffold templates);
 *                     ADR 0177 (PK4, the release gate).
 */
import { existsSync, readdirSync, renameSync } from "node:fs";
import { join } from "node:path";

import { library } from "@stackra/tsdown-config";

// `.stackra/` exists only after `stackra gen`, and `build` does not wait for gen (the CLI that runs gen builds first).
// A runtime URL, so a config bundler never tries to resolve the file before gen has written it.
const url = new URL("./.stackra/tsdown.config.ts", import.meta.url);
const generated = existsSync(url) ? (await import(url.href)).default : {};

/** The shipped copy's folder under `outDir` (SCAFFOLD_TEMPLATE_PATHS.shipped is `dist/` plus this). */
const SHIPPED = "scaffold-templates";
/** The name a template manifest ships under (SCAFFOLD_TEMPLATE_PATHS.manifest). */
const MANIFEST = "package.json.tmpl";

/**
 * Renames every `package.json` under `dir` to `package.json.tmpl`, so the tarball holds no nested manifest.
 *
 * @param dir - the shipped template folder; nothing happens when it does not exist.
 * @example
 * shipManifests("dist/scaffold-templates"); // apps/console/package.json -> apps/console/package.json.tmpl
 */
function shipManifests(dir: string): void {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true }))
    if (entry.isFile() && entry.name === "package.json")
      renameSync(join(entry.parentPath, entry.name), join(entry.parentPath, MANIFEST));
}

export default {
  ...generated,
  ...library({ stackra: "src/node/stackra.ts" }),
  // After the clean: core's templates as dist/scaffold-templates, which `scaffoldTemplates` reads where the workspace
  // has none (SCAFFOLD_TEMPLATE_PATHS; scaffold-templates.function.test.ts holds the two together).
  // The per-release upgrade notes as dist/upgrade-notes, which `stackra upgrade` and `upgrade-notes` print in an app
  // (UPGRADE_NOTES_PATHS; the index page goes too and is never read as a note).
  copy: [
    { from: "../../../tools/scaffold/templates", to: "dist", rename: SHIPPED },
    {
      from: "../../../apps/docs/src/docs/customers/upgrading",
      to: "dist",
      rename: "upgrade-notes",
    },
  ],
  hooks: {
    // tsdown copies before this hook, on every build and rebuild.
    "build:done": ({ options }: { options: { outDir: string } }): void =>
      shipManifests(join(options.outDir, SHIPPED)),
  },
};
