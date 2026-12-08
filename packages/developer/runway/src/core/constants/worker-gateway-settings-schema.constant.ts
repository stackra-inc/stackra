/**
 * Stackra file contract:
 * Purpose: `WORKER_GATEWAY_SETTINGS_SCHEMA`, the `targets.cloudflare-workers.gateway` block: the product's one public
 *          API host on Workers (STA-3827), modelled on the API gateway Encore runs for the Node target. A gateway Worker
 *          written by gen owns that host and reaches each generated service Worker through a service binding; the
 *          services themselves keep no public hostname. This block holds whether the gateway runs (`enabled`, on by
 *          default), the Worker's name per environment (a template over `{environment}`), each member's route (at
 *          `/<key>` by default, another `mount`, or left out with `false`) and the operational Worker settings a member
 *          has (`customDomains` for the API host, observability, placement, rollout...), again per environment under
 *          `environments`.
 * Boundary: validation with defaults; every value is a name, a path or a host, never a secret. The checks that need the
 *           whole target block (a route naming no service member, two routes on one mount, a member keyed `gateway`) are
 *           `checkWorkersGateway`'s. Later steps of STA-3827 add the gateway's auth, metrics, CORS and limits here.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); ADR 0519 (operational settings in runway.yaml); STA-3827.
 */
import { z } from "zod";

import { GATEWAY_MOUNT_PATTERN } from "#core/constants/gateway-mount-pattern.constant";
import { KEY_SCHEMA } from "#core/constants/key-schema.constant";
import { WORKER_SETTINGS_SCHEMA } from "#core/constants/worker-settings-schema.constant";

/** One member's route: `false` leaves it out of the gateway; otherwise its mount, `/<key>` by default. */
const ROUTE_SCHEMA = z.union([
  z.literal(false),
  z.strictObject({
    // The path prefix the service is reached under; `/` puts its own paths at the root of the API host, as Encore's
    // gateway serves every service. The mount is stripped before the service sees the path.
    mount: z
      .string()
      .regex(
        GATEWAY_MOUNT_PATTERN,
        "Expected a mount such as /billing: slash-separated path segments",
      )
      .optional(),
  }),
]);

/** A Worker name template over `{environment}` (and `{member}`, which is `gateway`). */
const NAME_TEMPLATE = z
  .string()
  .regex(
    /^(?:[a-z0-9-]|\{member\}|\{environment\})+$/,
    "Expected lower-case letters, digits, dashes, {member} and {environment}",
  );

/** The gateway block of `targets.cloudflare-workers`. */
export const WORKER_GATEWAY_SETTINGS_SCHEMA = WORKER_SETTINGS_SCHEMA.extend({
  /** Whether the gateway runs; on by default. Off, a service is reached from outside only with `public: true`. */
  enabled: z.boolean().default(true),
  /** The gateway Worker's name in each environment. Prefix it with the product so two products never share one. */
  name: NAME_TEMPLATE.default("gateway-{environment}"),
  /** Per member key: its mount, or `false` to leave it out. A generated service not listed is at `/<key>`. */
  routes: z.record(KEY_SCHEMA, ROUTE_SCHEMA).default(() => ({})),
  /** Per environment: the operational settings, its `customDomains` (the API host) above all. */
  environments: z.record(KEY_SCHEMA, WORKER_SETTINGS_SCHEMA).optional(),
});
