/**
 * Stackra file contract:
 * Purpose: `appRepo(options)`, a test fixture: a temporary repository laid out as a created app's, with the shipped
 *          Stackra placeholders copied into `assets/brand/` (`placeholders/` of this package, byte for byte), a short
 *          `assets/brand/README.md` and a `brand.yaml` for the families given, so the app asset kit runs against what
 *          the template ships.
 * Boundary: test support only; writes under the OS temporary folder and returns its path; the caller removes it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (as amended: the app asset kit).
 */
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { brandYaml } from "#core/functions/__tests__/brand-yaml.fixture";
import { PLACEHOLDERS } from "#core/functions/__tests__/placeholders.fixture";

/**
 * A temporary app repository with the placeholders and a `brand.yaml`.
 *
 * @example
 * const root = appRepo({ targets: ["repository", "email"] });
 */
export function appRepo(options: {
  readonly targets: readonly string[];
  readonly extra?: string;
}): string {
  const root = mkdtempSync(join(tmpdir(), "stackra-assets-"));
  mkdirSync(join(root, "assets/brand"), { recursive: true });
  for (const file of ["mark.svg", "mark.mono.png", "logo.svg", "logo.dark.svg", "NOTICE"])
    cpSync(join(PLACEHOLDERS, file), join(root, "assets/brand", file));
  writeFileSync(join(root, "assets/brand/brand.yaml"), brandYaml(options.targets, options.extra));
  writeFileSync(join(root, "assets/brand/README.md"), "# Brand sources\n\nTeaching text.\n");
  return root;
}
