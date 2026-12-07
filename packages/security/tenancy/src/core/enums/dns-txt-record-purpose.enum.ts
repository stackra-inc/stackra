/**
 * Stackra file contract:
 * Purpose: `DnsTxtRecordPurpose`, what a custom hostname's TXT record proves: the hostname's ownership, or domain
 *          control for its certificate (STA-3549).
 * Boundary: an `Enum.of` value plus the type of the same name; the `purpose` of a `DnsTxtRecord`.
 * Runtime: isomorphic
 * Governing contract: ADR 0276 (decisions 2 and 3); ADR 0231 (codes); STA-3549.
 */
import { Enum } from "@stackra/contracts";

/** The two kinds of TXT record a scope's owner adds. */
export const DnsTxtRecordPurpose = Enum.of({
  /** Proves the scope owns the hostname. */
  Ownership: "ownership",
  /** Proves domain control for the hostname's DV certificate. */
  Certificate: "certificate",
});

/** One of the codes above. */
export type DnsTxtRecordPurpose = Enum.Value<typeof DnsTxtRecordPurpose>;
