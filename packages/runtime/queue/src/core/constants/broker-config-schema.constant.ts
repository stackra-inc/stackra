/**
 * Stackra file contract:
 * Purpose: `BROKER_CONFIG_SCHEMA`, the zod schema this package ships for `BrokerConfig` (exported as `BrokerConfig$`):
 *          which broker publisher runs, and the Valkey server, key prefix and stream length of the `valkey` driver.
 * Boundary: the stand-in for what gen writes for this package. Every field and nested field has a default, so
 *           `.parse({})` gives the full defaults; they equal `BrokerOptions`' initializers (tested). `valkeyUrl` is the
 *           `QUEUE_BROKER_VALKEY_URL` secret, empty when unset.
 *           A deployed environment (`environment`, from `STACKRA_ENVIRONMENT` only, STA-2844) refuses `driver` `memory`
 *           through `refuseDevOnly` of @stackra/config, so boot fails with `ConfigInvalidError` naming the field (ADR
 *           0541 amendment of 2026-12-09, STA-3944).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26); ADR 0173 (no secret values in config); ADR 0148 (decision 3).
 */
import { refuseDevOnly, RUNNING_ENVIRONMENT_SCHEMA } from "@stackra/config";
import { z } from "zod";

import { BROKER_PUBLISHERS } from "#core/constants/broker-publishers.constant";

/** The shipped `BrokerConfig$`. */
export const BROKER_CONFIG_SCHEMA = z
  .object({
    driver: z.enum(BROKER_PUBLISHERS).default("memory"),
    valkeyUrl: z.string().default(""),
    valkey: z
      .object({
        keyPrefix: z.string().default("broker:"),
        maxLength: z.number().int().min(1).default(100_000),
      })
      .default(() => ({ keyPrefix: "broker:", maxLength: 100_000 })),
    cloudflareQueues: z
      .object({
        bindingPrefix: z
          .string()
          .regex(/^[A-Z][A-Z0-9_]*$/, "a SCREAMING_SNAKE binding prefix")
          .default("QUEUE_"),
        bindings: z
          .record(z.string().min(1), z.string().regex(/^[A-Z][A-Z0-9_]*$/))
          .default(() => ({})),
        maxMessageBytes: z.number().int().min(1).max(131_072).default(131_072),
      })
      .default(() => ({ bindingPrefix: "QUEUE_", bindings: {}, maxMessageBytes: 131_072 })),
    // the one closed list (@stackra/config): a typo fails config, never runs as dev
    environment: RUNNING_ENVIRONMENT_SCHEMA,
  })
  .superRefine(
    refuseDevOnly("queue.broker", {
      driver: {
        why: "keeps published messages in one process and loses them on restart",
        select: "valkey, topic or cloudflare_queues",
      },
    }),
  );
