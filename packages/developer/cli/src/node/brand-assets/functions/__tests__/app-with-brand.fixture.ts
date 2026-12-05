/**
 * Stackra file contract:
 * Purpose: `appWithBrand(targets)`, a test fixture: a temporary workspace root (`pnpm-workspace.yaml`) holding the
 *          Stackra placeholders @stackra/brand-kit ships (`@stackra/brand-kit/placeholders/*`) and a `brand.yaml` for
 *          `targets`, as a created app has them.
 * Boundary: test support only; writes under the OS temporary folder; the caller removes it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (as amended: the app asset kit).
 */
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const require = createRequire(import.meta.url);

/**
 * A temporary app root with brand sources.
 *
 * @example
 * const root = appWithBrand(["repository", "email"]);
 */
export function appWithBrand(targets: readonly string[]): string {
  const root = mkdtempSync(join(tmpdir(), "stackra-cli-assets-"));
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages: []\n");
  mkdirSync(join(root, "assets/brand"), { recursive: true });
  for (const file of ["mark.svg", "mark.mono.png", "logo.svg", "logo.dark.svg"])
    copyFileSync(
      require.resolve(`@stackra/brand-kit/placeholders/${file}`),
      join(root, "assets/brand", file),
    );
  writeFileSync(
    join(root, "assets/brand/brand.yaml"),
    [
      "version: 1",
      "name: { en: Acme }",
      "mark: mark.svg",
      "markMono: mark.mono.png",
      "logo: { light: logo.svg, dark: logo.dark.svg }",
      'colors: { brand: "#1C1E21", onBrand: "#E2E9F0" }',
      `targets: [${targets.join(", ")}]`,
      "",
    ].join("\n"),
  );
  return root;
}
