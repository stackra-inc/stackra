/**
 * Stackra file contract:
 * Purpose: `ANALYTICS_DELIVERY_SCHEMA`, the zod schema of one `AnalyticsDelivery` from outside the code: the storage
 *          offline queue checks each stored item against it before the client sends it again, and the ingest action
 *          checks each relayed delivery (ADR 0483 decision 3).
 * Boundary: internal. A stored value comes from outside the code (another version wrote it, the device edited it), so
 *           it is checked at the trust boundary; an item that fails is skipped, never sent. Mirrors the envelope v2
 *           type with `kind` and `groups`; a change to the type changes this in the same commit. `properties` are
 *           typed, never free-form: at most 64 of them, each named like a schema field (letters, digits and `_`, so
 *           never a vendor's reserved `$set` or `$ip`) and holding a scalar (a string
 *           of at most 1024 characters, a finite number, a boolean or null) or a list of at most 50 scalars, so a
 *           relayed batch cannot carry a nested object, a raw body or a blob to a vendor (ADR 0147 amendment
 *           2026-12-09, STA-3957).
 * Runtime: isomorphic
 * Governing contract: ADR 0298 (decision 5); ADR 0483 (decision 3); ADR 0095 as amended (Zod at the boundary); ADR
 *                     0147 (amendment 2026-12-09, STA-3957: no free-form properties to a vendor).
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { AnalyticsDeliveryKind } from "#contracts/enums/analytics-delivery-kind.enum";

/** One property value: a bounded scalar. */
const SCALAR = z.union([z.string().max(1024), z.number(), z.boolean(), z.null()]);

/** The properties of a delivery: named like schema fields, each a scalar or a short list of scalars. */
const PROPERTIES = z
  .record(z.string().regex(/^[A-Za-z_]\w{0,63}$/), z.union([SCALAR, z.array(SCALAR).max(50)]))
  .refine((properties) => Object.keys(properties).length <= 64, {
    message: "a delivery carries at most 64 properties",
  });

/** A kept delivery. */
export const ANALYTICS_DELIVERY_SCHEMA = z.object({
  eventId: z.string().min(1),
  kind: z.enum(Enum.values(AnalyticsDeliveryKind)).exactOptional(),
  name: z.string().min(1),
  properties: PROPERTIES,
  occurredAt: z.string().min(1),
  anonymousId: z.string().min(1),
  userId: z.string().min(1).exactOptional(),
  groups: z.record(z.string().min(1), z.string().min(1)).exactOptional(),
  sessionId: z.string().min(1),
  context: z.object({
    library: z.object({ name: z.string(), version: z.string().exactOptional() }),
    page: z.object({ path: z.string() }).exactOptional(),
    screen: z.object({ name: z.string() }).exactOptional(),
    locale: z.string().exactOptional(),
    appVersion: z.string().exactOptional(),
    device: z
      .object({
        os: z.string(),
        osVersion: z.string().exactOptional(),
        build: z.string().exactOptional(),
        type: z.string().exactOptional(),
      })
      .exactOptional(),
    region: z.string().exactOptional(),
  }),
});
