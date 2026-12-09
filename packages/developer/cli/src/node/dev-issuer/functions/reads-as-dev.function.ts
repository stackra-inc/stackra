/**
 * Stackra file contract:
 * Purpose: `readsAsDev(env)`, whether the one environment reader (`readEnvironment` of @stackra/config, STA-2844)
 *          answers `dev` for the developer's environment: the only environment the dev issuer's keys and the
 *          console's one-time sign-in codes work in.
 * Boundary: pure; a variable the reader refuses (a typo) is not `dev`, never an error here.
 * Runtime: node
 * Governing contract: ADR 0206 (amendment of 2026-11-26: the dev issuer); ADR 0296 (amendment 2026-11-26: the
 *                     environment comes from the runtime only); ADR 0515 (decision 5); STA-2844.
 */
import { DEV_ISSUER } from "#node/dev-issuer/constants/dev-issuer.constant";
import { ConfigInvalidError, readEnvironment } from "@stackra/config";

/**
 * Whether `env` reads as `dev`.
 *
 * @example
 * readsAsDev(process.env); // true on a developer machine with STACKRA_ENVIRONMENT unset
 */
export function readsAsDev(env: Readonly<Record<string, string | undefined>>): boolean {
  try {
    return readEnvironment(env) === DEV_ISSUER.environment;
  } catch (error) {
    if (error instanceof ConfigInvalidError) return false;
    throw error;
  }
}
