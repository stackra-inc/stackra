/**
 * Stackra file contract:
 * Purpose: `refuseDeployedDevSignIn(config)`, the Workers boot's second guard on dev sign-in (STA-3978, audit F9): a
 *          Worker whose environment reads `dev` (its `STACKRA_WORKER_PLATFORM` binding says `local`) and that carries
 *          the dev issuer's key set beside a deployed identity provider (`STACKRA_BEARER_ISSUER` on a public host)
 *          fails its boot, so a deploy that carried the developer's binding by mistake never takes dev tokens.
 * Boundary: pure; reads `devKeys` and `issuer` only. No dev keys, no issuer, or an issuer on a loopback or reserved local
 *           host (`localhost`, `127.x`, `[::1]`, `*.localhost`, `*.test`, `*.local`, `*.internal`) passes. On Node the
 *           environment comes from the engine, which a deploy cannot fake, so only the Workers boot runs it. Runway
 *           refuses the binding names themselves (`WORKER_RESERVED_VARIABLES`), the first guard.
 * Runtime: isomorphic
 * Governing contract: ADR 0206 (amendment of 2026-11-26: the dev issuer, and of 2026-12-09); ADR 0542 (decision 2);
 *                     RFC 6761 (reserved local names).
 */
import { ConfigInvalidError } from "@stackra/config";

import type { BearerConfig } from "#config/bearer.config";
import { DEV_ISSUER } from "#core/constants/dev-issuer.constant";

/** The hosts a developer machine's own issuer runs on: loopback and the reserved local names (RFC 6761). */
const LOCAL_HOST =
  /^(?:localhost|127(?:\.\d{1,3}){3}|\[::1\]|.+\.(?:localhost|test|local|internal))$/i;

/**
 * Throws when dev keys sit beside a deployed issuer.
 *
 * @param config - the bearer configuration; only `devKeys` and `issuer` are read.
 * @throws ConfigInvalidError naming the dev keys variable, never its value.
 * @example
 * if (container.has(BearerConfig)) refuseDeployedDevSignIn(container.get(BearerConfig));
 */
export function refuseDeployedDevSignIn(config: Pick<BearerConfig, "devKeys" | "issuer">): void {
  if (config.devKeys.trim() === "" || config.issuer === "") return;
  let host: string;
  try {
    host = new URL(config.issuer).hostname;
  } catch {
    host = "";
  }
  if (LOCAL_HOST.test(host)) return;
  throw new ConfigInvalidError("BearerConfig", [
    {
      path: DEV_ISSUER.keysVariable,
      message:
        "is set beside a deployed issuer (STACKRA_BEARER_ISSUER on a public host); the dev issuer runs only on a " +
        "developer machine, with no issuer or a local one",
    },
  ]);
}
