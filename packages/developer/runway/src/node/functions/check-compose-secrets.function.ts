/**
 * Stackra file contract:
 * Purpose: `checkComposeSecrets(context)`, the check `stackra runway compose up` runs on the secrets file before it
 *          starts anything (loop 1 step 10, STA-3273): the file exists, only its owner can read or write it (no group
 *          or other bit in its mode), and it holds a line for every name the plan needs (`composeSecretNamesOf`).
 * Boundary: reads the file's mode and its names, never prints or returns a value; throws `RunwayUnresolvedError`
 *           naming what is wrong.
 * Runtime: node
 * Governing contract: ADR 0173; the 2026-12-04 loop 1 plan, step 10 (the secrets file has mode 0600).
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { composeSecretNamesOf } from "#core/functions/compose-secret-names-of.function";
import type { ComposeContext } from "#node/types/compose-context.type";

/**
 * Checks the secrets file before `up`: it exists, only its owner can read it, and it holds every name.
 *
 * @param context - the Compose context.
 * @returns the file's absolute path.
 * @throws RunwayUnresolvedError naming what is wrong (never a value).
 * @example
 * checkComposeSecrets(readComposeContext(root, "production")); // "/work/acme/.stackra/deploy/compose/production/secrets.env"
 */
export function checkComposeSecrets(context: ComposeContext): string {
  const path = join(context.deployDir, COMPOSE_DEPLOY.secretsFile);
  if (!existsSync(path))
    throw new RunwayUnresolvedError(
      `no ${COMPOSE_DEPLOY.secretsFile} yet: run \`stackra runway compose secrets\` with each value in its environment`,
    );
  if ((statSync(path).mode & 0o077) !== 0)
    throw new RunwayUnresolvedError(
      `${COMPOSE_DEPLOY.secretsFile} can be read by other users: run \`chmod 600\` on it, or write it again`,
    );
  const present = new Set(
    readFileSync(path, "utf8")
      .split("\n")
      .filter((line) => line !== "" && !line.startsWith("#"))
      .map((line) => line.slice(0, line.indexOf("="))),
  );
  const missing = composeSecretNamesOf(context.facts, context.memberSecrets).filter(
    (name) => !present.has(name),
  );
  if (missing.length > 0)
    throw new RunwayUnresolvedError(
      `${COMPOSE_DEPLOY.secretsFile} has no value for ${missing.join(", ")}: write it again with \`stackra runway compose secrets\``,
    );
  return path;
}
