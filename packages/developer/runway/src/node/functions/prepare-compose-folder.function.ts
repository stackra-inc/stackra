/**
 * Stackra file contract:
 * Purpose: `prepareComposeFolder(deployDir)`, makes the Compose target's folder (`.stackra/deploy/compose/`) and
 *          writes `.stackra/deploy/.gitignore` holding `*`, so nothing Runway writes there (the secrets file above
 *          all) can be committed, whatever the app's own `.gitignore` says.
 * Boundary: writes only those two paths; idempotent.
 * Runtime: node
 * Governing contract: ADR 0173 (values never in git); the 2026-12-04 loop 1 plan, step 10.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/** The ignore file's text: every file below `.stackra/deploy/`, itself included. */
const IGNORE_ALL =
  "# Written by stackra runway: nothing under .stackra/deploy/ is ever committed.\n*\n";

/**
 * Makes the folder and its ignore file.
 *
 * @param deployDir - the absolute Compose folder (`<root>/.stackra/deploy/compose`).
 * @example
 * prepareComposeFolder("/work/acme/.stackra/deploy/compose");
 */
export function prepareComposeFolder(deployDir: string): void {
  mkdirSync(deployDir, { recursive: true });
  writeFileSync(join(dirname(deployDir), ".gitignore"), IGNORE_ALL);
}
