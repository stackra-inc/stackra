/**
 * Stackra file contract:
 * Purpose: `GET_METER_TOTAL_QUERY`, the descriptor of the usage service's `usage.meters.meter.total@1`
 *          (`GET /app/meters/total`): one meter's total over `[from, to)` in the call's own scope, with how long it may
 *          be cached.
 * Boundary: internal to the package, used by TransportMeterServiceChannelDriver; the same descriptor gen writes into a
 *           host's `#stackra/clients/usage` from the usage service's manifest (Figentra Billing's `usage` service).
 *           Only the fields of `MeterTotalWire` are decoded; the rest of the answer is dropped. A change to it is a
 *           new query version.
 * Runtime: isomorphic
 * Governing contract: ADR 0216 (decisions 3 and 5, as amended 2026-12-07: quota totals from the usage service); ADR
 *                     0260 (decisions 3, 4 and 6); STA-3542.
 */
import { HttpMethod } from "@stackra/contracts";
import { z } from "zod";

import { remoteQuery } from "#core/functions/remote-query.function";

/**
 * The remote query `usage.meters.meter.total@1`.
 *
 * @example
 * await transport.send(clientRequest(GET_METER_TOTAL_QUERY, { meter: "ai.tokens", from, to }));
 */
export const GET_METER_TOTAL_QUERY = remoteQuery("usage.meters.meter.total@1", {
  input: z.object({
    meter: z.string().min(1),
    from: z.string(),
    to: z.string(),
  }),
  output: z.object({
    scopeId: z.string().nullable(),
    meter: z.string(),
    from: z.string(),
    to: z.string(),
    total: z.number(),
    maxAgeSeconds: z.number().int().min(0),
  }),
  endpoint: { method: HttpMethod.Get, path: "/app/meters/total" },
});
