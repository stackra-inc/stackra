/**
 * Stackra file contract:
 * Purpose: `composeSecretsFileOf(context, values)`, one environment's secrets file as `stackra runway compose secrets`
 *          writes it (loop 1 step 10, STA-3273): the names the plan needs (`composeSecretNamesOf`: Runway's database
 *          names and the names the member runways declare) and the file's text from the operator's values
 *          (`secretsFileOf`). `writeComposeSecrets` writes it here; on a host the runway names, the command sends it
 *          over SSH's standard input (`ComposeHostConnection.writeSecrets`).
 * Boundary: pure over its inputs; the text holds the values, so the caller only ever writes it to a mode 0600 file or
 *           a standard input, never to a log or an argument. Throws `RunwayUnresolvedError` listing every refusal of
 *           `secretsFileOf` (a missing value, one a file cannot hold, a weak database password).
 * Runtime: node
 * Governing contract: ADR 0173 (values never in git, never an argument); the 2026-12-04 loop 1 plan, step 10.
 */
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { composeSecretNamesOf } from "#core/functions/compose-secret-names-of.function";
import { secretsFileOf } from "#core/functions/secrets-file-of.function";
import type { ComposeContext } from "#node/types/compose-context.type";

/**
 * The names and the text of the secrets file.
 *
 * @param context - the Compose context (`readComposeContext`).
 * @param values - the operator's values by name (the command passes its environment).
 * @throws RunwayUnresolvedError when a value is missing, cannot be held, or is a weak database password.
 * @example
 * composeSecretsFileOf(readComposeContext(root, "production"), process.env).names;
 * // ["STACKRA_DB_ADMIN_PASSWORD", "STACKRA_DB_APP_PASSWORD", "STACKRA_AUTH_SIGNING_KEY"]
 */
export function composeSecretsFileOf(
  context: Pick<ComposeContext, "facts" | "memberSecrets">,
  values: Readonly<Record<string, string | undefined>>,
): { readonly names: readonly string[]; readonly content: string } {
  const names = composeSecretNamesOf(context.facts, context.memberSecrets);
  const file = secretsFileOf(names, values);
  if (file.content === undefined)
    throw new RunwayUnresolvedError(
      `the secrets file is refused:\n${file.issues.map((issue) => `  ${issue.code}: ${issue.message}`).join("\n")}`,
    );
  return { names, content: file.content };
}
