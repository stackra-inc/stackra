/**
 * Stackra file contract:
 * Purpose: `DnsTxtRecord`, one DNS TXT record a scope's owner adds at their DNS host for a custom hostname: the
 *          ownership proof or a certificate validation (STA-3549).
 * Boundary: type only; public DNS values, shown to the scope's admins so they can copy them, never a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0276 (decisions 2 and 3); STA-3549.
 */
import type { DnsTxtRecordPurpose } from "#core/enums/dns-txt-record-purpose.enum";

/** One TXT record to add. */
export type DnsTxtRecord = {
  /** What the record proves: the hostname's ownership, or the certificate's domain control. */
  readonly purpose: DnsTxtRecordPurpose;
  /** The record's full name, such as `_cf-custom-hostname.shop.acme.example`. */
  readonly name: string;
  /** The record's value. */
  readonly value: string;
};
