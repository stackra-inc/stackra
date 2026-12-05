/**
 * Stackra file contract:
 * Purpose: `writeBrandSources(repository, targets)`, a test fixture: writes an app's `assets/brand/` as a created app
 *          has it (the Stackra placeholders @stackra/brand-kit ships, and a `brand.yaml` for `targets`), so Runway's
 *          release gate is tested against real source files.
 * Boundary: test support only; writes under the repository given.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (as amended: the app asset kit, decision D6).
 */
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(import.meta.url);

/**
 * Writes the placeholder brand sources and a `brand.yaml` into `repository`.
 *
 * @example
 * writeBrandSources(repository, ["repository", "email"]);
 */
export function writeBrandSources(repository: string, targets: readonly string[]): void {
  mkdirSync(join(repository, "assets/brand"), { recursive: true });
  for (const file of ["mark.svg", "mark.mono.png", "logo.svg", "logo.dark.svg"])
    copyFileSync(
      require.resolve(`@stackra/brand-kit/placeholders/${file}`),
      join(repository, "assets/brand", file),
    );
  writeFileSync(
    join(repository, "assets/brand/brand.yaml"),
    [
      "version: 1",
      "name: { en: Acme }",
      "mark: mark.svg",
      "markMono: mark.mono.png",
      "logo: { light: logo.svg, dark: logo.dark.svg }",
      'colors: { brand: "#1C1E21" }',
      `targets: [${targets.join(", ")}]`,
      "",
    ].join("\n"),
  );
}
