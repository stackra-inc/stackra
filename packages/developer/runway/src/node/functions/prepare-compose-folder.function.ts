/**
 * Stackra file contract:
 * Purpose: `prepareComposeFolder(context)`, makes one environment's Compose folder (`.stackra/deploy/compose/<env>/`)
 *          and writes `.stackra/deploy/.gitignore` holding `*`, so nothing Runway writes there (the secrets files above
 *          all) can be committed, whatever the app's own `.gitignore` says; and adds `.stackra/deploy/` to the
 *          repository's `.dockerignore` (making it when absent), so a Docker build of the repository never copies
 *          a secrets file into an image.
 * Boundary: writes only those three paths; idempotent (the `.dockerignore` line is added once).
 * Runtime: node
 * Governing contract: ADR 0173 (values never in git); the 2026-12-04 loop 1 plan, step 10.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import type { ComposeContext } from "#node/types/compose-context.type";

/** The comment above the `.dockerignore` line Runway adds. */
const DOCKER_IGNORE =
  "# Added by stackra runway: the Compose secrets files never enter a Docker build context.\n";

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
  // A Docker build of the repository root (`COPY . .`) must not take the secrets files with it either.
  const dockerignore = join(context.root, ".dockerignore");
  const lines = existsSync(dockerignore) ? readFileSync(dockerignore, "utf8").split("\n") : [];
  if (!lines.some((line) => line.trim() === `${COMPOSE_DEPLOY.ignoredFolder}/`))
    appendFileSync(dockerignore, `${DOCKER_IGNORE}${COMPOSE_DEPLOY.ignoredFolder}/\n`);
}
