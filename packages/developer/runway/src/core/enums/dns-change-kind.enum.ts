/**
 * Stackra file contract:
 * Purpose: `DnsChangeKind`, how `runway dns plan` labels each line (STA-3856): a record or ingress rule to create, an
 *          identical record Runway did not create that it adopts by marking it, one of Runway's own that it updates or
 *          deletes, one it refuses to touch (not its own and not identical), and one already as declared (`keep`).
 * Boundary: an `Enum.of` value plus the type of the same name; `planDns` is the one writer of plan lines. A `refuse`
 *           line stops `runway dns apply` before any write.
 * Runtime: isomorphic
 * Governing contract: STA-3856 (owner ruling 2026-12-09: Runway owns the DNS records of the hosts it provisions, and
 *                     shows each before applying it); ADR 0352 (decision 6: plan before apply).
 */
import { Enum } from "@stackra/contracts";

/** One case per kind of plan line. */
export const DnsChangeKind = Enum.of({
  /** The record or rule does not exist: Runway creates it, marked as its own. */
  Create: "create",
  /** An unmarked record identical to the declared one (made by hand): Runway marks it as its own and changes nothing else. */
  Adopt: "adopt",
  /** Runway's own record, or the declared hostname's rule, differs from the declaration: Runway rewrites it. */
  Update: "update",
  /** Runway's own record of a hostname no longer declared, and that hostname's rule: Runway removes them. */
  Delete: "delete",
  /** A record Runway did not create and that is not identical, or one another runway marked: left as it is. */
  Refuse: "refuse",
  /** Already as declared. */
  Keep: "keep",
});

/** One of the codes above. */
export type DnsChangeKind = Enum.Value<typeof DnsChangeKind>;
