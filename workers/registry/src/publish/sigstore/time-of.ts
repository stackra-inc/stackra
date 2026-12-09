/**
 * Stackra file contract:
 * Purpose: `timeOf`: the instant of a DER UTCTime or GeneralizedTime element, in milliseconds (STA-3976 F2).
 * Boundary: pure; throws `DerError` on any other form (RFC 5280 certificates use only these two, always in UTC).
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09); RFC 5280 4.1.2.5.
 */
import type { DerNode } from "#src/interfaces/der-node.interface";
import { DerError } from "#src/publish/sigstore/der-error";
import { valueOf } from "#src/publish/sigstore/value-of";

/**
 * The instant of a UTCTime (YYMMDDHHMMSSZ) or GeneralizedTime (YYYYMMDDHHMMSSZ) element, in milliseconds.
 *
 * @example
 * timeOf(der, notBefore); // 1796841848000
 */
export function timeOf(bytes: Uint8Array, node: DerNode): number {
  const text = new TextDecoder().decode(valueOf(bytes, node));
  const match =
    node.tag === 0x17
      ? /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(text)
      : node.tag === 0x18
        ? /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(text)
        : null;
  if (match === null) throw new DerError("certificate time is malformed");
  const [year = 0, month = 1, day = 1, hour = 0, minute = 0, second = 0] = match
    .slice(1)
    .map(Number);
  // RFC 5280 4.1.2.5.1: a two-digit year from 50 is 19YY, below 50 is 20YY.
  const fullYear = node.tag === 0x17 ? (year >= 50 ? 1900 + year : 2000 + year) : year;
  return Date.UTC(fullYear, month - 1, day, hour, minute, second);
}
