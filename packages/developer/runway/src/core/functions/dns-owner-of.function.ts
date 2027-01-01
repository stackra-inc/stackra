/**
 * Stackra file contract:
 * Purpose: `dnsOwnerOf(comment)`, which Runway project and environment a DNS record's comment marks it as owned by
 *          (`figentra/staging`), or `undefined` for a record Runway did not create (STA-3856). The mark may sit after
 *          a person's own note (`ZITADEL login | managed-by: runway figentra/staging`), as an adopted record keeps it.
 * Boundary: pure; reads the comment only.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import { RUNWAY_DNS } from "#core/constants/runway-dns.constant";

/** The mark and its `<project>/<environment>`, anywhere in the comment. */
const MARK = new RegExp(`${RUNWAY_DNS.markPrefix} ([a-z][a-z0-9-]*/[a-z]+)(?![a-z0-9/-])`);

/**
 * The owner a comment names.
 *
 * @example
 * dnsOwnerOf("managed-by: runway figentra/staging"); // "figentra/staging"
 * dnsOwnerOf("set by hand"); // undefined
 */
export function dnsOwnerOf(comment: string | undefined): string | undefined {
  return comment === undefined ? undefined : MARK.exec(comment)?.[1];
}
