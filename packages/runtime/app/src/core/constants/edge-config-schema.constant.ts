/**
 * Stackra file contract:
 * Purpose: `EDGE_CONFIG_SCHEMA`, the zod schema this package ships for `EdgeConfig` (exported as `EdgeConfig$`): which
 *          driver answers the edge signing keys and which keeps the seen request ids, the `env` driver's secret and the
 *          name the `secrets` driver reads it by.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the full
 *          defaults; they equal `EdgeOptions`' initializers (tested). `signingKeys` is the `STACKRA_EDGE_SIGNING_KEYS`
 *          secret, empty when unset; `signingKeysSecret` is a secret name (SCREAMING_SNAKE), never a value.
 *           A deployed environment (`environment`, from `STACKRA_ENVIRONMENT` only, STA-2844) refuses `nonces` `memory`
 *           (`keys` keeps `memory`: with no key it refuses every signed request) through `refuseDevOnly` of
 *           @stackra/config, so boot fails with `ConfigInvalidError` naming the field (ADR 0541 amendment of
 *           2026-12-09, STA-3944).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0437 (decision 4); ADR 0173.
 */
import { refuseDevOnly, RUNNING_ENVIRONMENT_SCHEMA } from "@stackra/config";
import { z } from "zod";

import { EDGE_DRIVERS } from "#core/constants/edge-drivers.constant";

// shortcut: authored until gen compiles this package's EdgeOptions into #stackra/schemas; replace with STA-339.
/** The shipped `EdgeConfig$`. */
export const EDGE_CONFIG_SCHEMA = z
  .object({
    keys: z.enum(EDGE_DRIVERS.keys).default("memory"),
    nonces: z.enum(EDGE_DRIVERS.nonces).default("memory"),
    signingKeys: z.string().default(""),
    signingKeysSecret: z
      .string()
      .regex(/^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/)
      .default("STACKRA_EDGE_SIGNING_KEYS"),
    // the one closed list (@stackra/config): a typo fails config, never runs as dev
    environment: RUNNING_ENVIRONMENT_SCHEMA,
  })
  .superRefine(
    refuseDevOnly("app.edge", {
      nonces: {
        why: "keeps the seen request ids in one instance, so a signed request replays against every other instance and after a restart",
        select: "cache, over a shared cache driver",
      },
    }),
  );
