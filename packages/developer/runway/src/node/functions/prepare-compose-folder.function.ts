/**
 * Stackra file contract:
 * Purpose: `prepareComposeFolder(context)`, makes one environment's Compose folder (`.stackra/deploy/compose/<env>/`)
 *          and writes `.stackra/deploy/.gitignore` holding `*`, so nothing Runway writes there (the secrets files above
 *          all) can be committed, whatever the app's own `.gitignore` says.
 * Boundary: writes only those two paths; idempotent.
 * Runtime: node
 * Governing contract: ADR 0173 (values never in git); the 2026-12-04 loop 1 plan, step 10.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import type { ComposeContext } from "#node/types/compose-context.type";

/** The ignore file's text: every file below `.stackra/deploy/`, itself included. */
const IGNORE_ALL =
  "# Written by stackra runway: nothing under .stackra/deploy/ is ever committed.\n*\n";

/**
 * Makes the environment's folder and the ignore file.
 *
 * @param context - the Compose context: its repository root and the environment's folder.
 * @example
 * prepareComposeFolder(readComposeContext("/work/acme", "production")); // .stackra/deploy/compose/production/
 */
export function prepareComposeFolder(context: Pick<ComposeContext, "root" | "deployDir">): void {
  mkdirSync(context.deployDir, { recursive: true });
  writeFileSync(join(context.root, COMPOSE_DEPLOY.ignoredFolder, ".gitignore"), IGNORE_ALL);
}
