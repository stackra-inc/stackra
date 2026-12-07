/**
 * Stackra file contract:
 * Purpose: `DevServiceRuntime`, where `stackra dev` runs a service on the developer's machine: on the self-hosted
 *          service runtime with its dev compose (`engine`, Docker), or on local workerd through `wrangler dev`
 *          (`worker`, no Docker), the same runtime the service is deployed to when its environments send it to
 *          Cloudflare Workers (ADR 0542). `devServiceRuntimeOf` reads which one a runway asks for.
 * Boundary: an `Enum.of` value plus the type of the same name; data only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 1: Workers is a destination chosen in runway.yaml); STA-3294 (Q10).
 */
import { Enum } from "@stackra/contracts";

/** One case per dev runtime of a service. */
export const DevServiceRuntime = Enum.of({
  /** The self-hosted service runtime with the dev compose (Valkey, Postgres, …): the default, and needs Docker. */
  Engine: "engine",
  /** Local workerd through `wrangler dev`, with Postgres from a URL or PGlite: no Docker. */
  Worker: "worker",
});

/** One of the codes above. */
export type DevServiceRuntime = Enum.Value<typeof DevServiceRuntime>;
