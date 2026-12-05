/**
 * Stackra file contract:
 * Purpose: `writeOwnBrand(repository)`, a test fixture: an app's `assets/brand/` with its own mark (not a Stackra
 *          placeholder) and a `brand.yaml`, so tests of production builds and store submissions pass the app asset
 *          kit's release gate, which refuses a product without `brand.yaml`.
 * Boundary: test support only; writes under the repository given.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (as amended: the app asset kit, decision D6).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Writes an app-owned mark and its `brand.yaml` into `repository`.
 *
 * @example
 * writeOwnBrand(repository);
 */
export function writeOwnBrand(repository: string): void {
  mkdirSync(join(repository, "assets/brand"), { recursive: true });
  writeFileSync(
    join(repository, "assets/brand/mark.svg"),
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>\n',
  );
  writeFileSync(
    join(repository, "assets/brand/brand.yaml"),
    'version: 1\nname: { en: Acme }\nmark: mark.svg\ncolors: { brand: "#1C1E21" }\ntargets: [mobile, web]\n',
  );
}
