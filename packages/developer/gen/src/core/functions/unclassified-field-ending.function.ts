/**
 * Stackra file contract:
 * Purpose: `unclassifiedFieldEnding(name)`, the name heuristic of the gen rule `field_unclassified`: the ending of
 *          `UNCLASSIFIED_FIELD_NAMES` a field name has once lower-cased with letters and digits only, or undefined when it
 *          looks neither personal nor secret.
 * Boundary: pure. `token_hash`, `tokenHash` and `TOKEN_HASH` all read `tokenhash`; a count (`inputTokens`) or a
 *           reference to a secret by name (`secretName`) ends with none of the endings.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment 2026-12-09, STA-3957: classification coverage).
 */
import { UNCLASSIFIED_FIELD_NAMES } from "#core/constants/unclassified-field-names.constant";

/**
 * The heuristic's ending `name` matches.
 *
 * @example
 * unclassifiedFieldEnding("refresh_token"); // "token"
 * unclassifiedFieldEnding("inputTokens");   // undefined
 */
export function unclassifiedFieldEnding(name: string): string | undefined {
  const plain = name.toLowerCase().replaceAll(/[^a-z0-9]/g, "");
  return UNCLASSIFIED_FIELD_NAMES.find((ending) => plain.endsWith(ending));
}
