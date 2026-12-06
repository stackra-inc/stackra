/**
 * Stackra file contract:
 * Purpose: `SECURITY_TXT`, the body of `/.well-known/security.txt` (RFC 9116) that the `stackra-docs` Worker serves:
 *          where to report a vulnerability (the GitHub private report form and the security mailbox), the disclosure
 *          policy page, the canonical URL, the preferred language and when the file expires.
 * Boundary: one text constant; no secret and no personal data (the mailbox is a role address). Renew `Expires` before
 *           it passes: the Worker test fails once the date is past, and RFC 9116 asks for less than a year ahead.
 * Runtime: worker
 * Governing contract: RFC 9116; ADR 0187; SECURITY.md; launch checklist item A31.
 */

/** The security.txt body, CRLF-free, ending with a newline. Reviewed 2026-12-06; expires 2027-06-06. */
export const SECURITY_TXT = [
  "# Report security problems in Stackra privately. Never open a public issue.",
  "Contact: https://github.com/stackra-inc/stackra/security/advisories/new",
  "Contact: mailto:security@figentra.com",
  "Expires: 2027-06-06T00:00:00.000Z",
  "Policy: https://docs.stackra.figentra.com/customers/disclosure",
  "Canonical: https://docs.stackra.figentra.com/.well-known/security.txt",
  "Preferred-Languages: en",
  "",
].join("\n");
