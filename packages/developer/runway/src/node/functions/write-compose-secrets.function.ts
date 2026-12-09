/**
 * Stackra file contract:
 * Purpose: `writeComposeSecrets(context, values)`, `stackra runway compose secrets` (loop 1 step 10, STA-3273): writes
 *          one environment's secrets file, `.stackra/deploy/compose/<env>/secrets.env`, with mode 0600, from the values the
 *          operator supplies for every name the plan needs (`composeSecretsFileOf`: Runway's database names and the
 *          names the member runways declare). The command passes the operator's environment, so a value is set as
 *          `export NAME=…` (or by the operator's secret tool) for that one command and is never typed into a file.
 *          An environment on a host the runway names gets the same text over SSH instead (STA-3273).
 * Boundary: writes one file, under a folder whose `.gitignore` ignores everything; never generates a value, never
 *           prints one (the result is names only). It throws `RunwayUnresolvedError` listing every refusal of
 *           `secretsFileOf` (through `composeSecretsFileOf`) and writes nothing then.
 * Runtime: node
 * Governing contract: ADR 0173 (values never in git); the 2026-12-04 loop 1 plan, step 10 (the secrets file, mode 0600,
 *                     from the runway's declared secrets, values supplied by the operator).
 */
import { renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { composeSecretsFileOf } from "#node/functions/compose-secrets-file-of.function";
import { prepareComposeFolder } from "#node/functions/prepare-compose-folder.function";
import type { ComposeContext } from "#node/types/compose-context.type";

/** Owner read and write only. */
const OWNER_ONLY = 0o600;

/**
 * Writes the secrets file.
 *
 * @param context - the Compose context (`readComposeContext`).
 * @param values - the operator's values by name (the command passes its environment).
 * @returns the names written, in order.
 * @throws RunwayUnresolvedError when a value is missing, cannot be held, or is a weak database password.
 * @example
 * writeComposeSecrets(readComposeContext(root, "production"), process.env);
 * // ["STACKRA_DB_ADMIN_PASSWORD", "STACKRA_DB_APP_PASSWORD", "STACKRA_AUTH_SIGNING_KEY"]
 */
export function writeComposeSecrets(
  context: ComposeContext,
  values: Readonly<Record<string, string | undefined>>,
): readonly string[] {
  const { names, content } = composeSecretsFileOf(context, values);
  prepareComposeFolder(context);
  const path = join(context.deployDir, COMPOSE_DEPLOY.secretsFile);
  // A new file, created 0600, then renamed over the old one: no moment where the values sit in a wider file.
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, content, { mode: OWNER_ONLY, flag: "wx" });
  renameSync(temporary, path);
  return names;
}
