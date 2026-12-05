/**
 * Stackra file contract:
 * Purpose: `ownPackageRoot(moduleUrl)`, the folder of the `@stackra/cli` package a module belongs to: the first
 *          `package.json` named `@stackra/cli` from the module's folder up. The launcher compares it with the app's
 *          own copy to know whether it already is that copy.
 * Boundary: reads `package.json` files only.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (open problem a: the global launcher); ADR 0083.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The package folder around `moduleUrl`.
 *
 * @param moduleUrl - a module's `import.meta.url` (built: `dist/stackra.mjs`; from source: `src/node/stackra.ts`).
 * @throws Error when no `@stackra/cli` package.json sits above it (a broken install).
 * @example
 * ownPackageRoot(import.meta.url); // "/usr/local/lib/node_modules/@stackra/cli"
 */
export function ownPackageRoot(moduleUrl: string): string {
  for (let folder = dirname(fileURLToPath(moduleUrl)); ; folder = dirname(folder)) {
    const file = join(folder, "package.json");
    if (
      existsSync(file) &&
      (JSON.parse(readFileSync(file, "utf8")) as { name?: unknown }).name === "@stackra/cli"
    )
      return folder;
    if (dirname(folder) === folder)
      throw new Error("no @stackra/cli package.json above the binary");
  }
}
