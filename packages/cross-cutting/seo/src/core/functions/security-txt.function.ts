/**
 * Stackra file contract:
 * Purpose: `securityTxt`, the text of `/.well-known/security.txt` (RFC 9116): `Contact` lines first (the order a
 *          reporter should try them), then `Expires`, `Encryption`, `Acknowledgments`, `Policy`, `Hiring`,
 *          `Preferred-Languages` and `Canonical`, one field per line, ending with a line break.
 * Boundary: a pure function. Every value is checked before it is written: a value with a line break would add a
 *           field, so it is refused, never stripped (the same rule as `robotsTxt`). A contact is a `mailto:`,
 *           `https://` or `tel:` URI; every other URL is `https://`, as RFC 9116 section 2.5 asks of web URIs. An
 *           invalid expiry date is refused. Whether a site serves the file at all is the caller's choice
 *           (`securityTxtResponse` serves it only when the configuration names a contact).
 * Runtime: isomorphic
 * Governing contract: RFC 9116; ADR 0301.
 */
import type { SecurityTxt } from "#core/types/security-txt.type";

/** The URI schemes RFC 9116 section 2.5.3 lists for a contact. */
const CONTACT = /^(?:mailto:|https:\/\/|tel:)\S+$/;

/** A web URI; RFC 9116 section 2.5 requires `https` for every web URI in the file. */
const HTTPS = /^https:\/\/\S+$/;

/** A language tag (RFC 5646), loosely: letters, digits and hyphens. */
const LANGUAGE = /^[A-Za-z]{1,8}(?:-[A-Za-z0-9]{1,8})*$/;

/**
 * `value` checked against `pattern`, trimmed.
 *
 * @throws TypeError when `value` holds a line break or does not match.
 */
function checked(field: string, value: string, pattern: RegExp): string {
  if (/[\r\n]/.test(value)) throw new TypeError(`A security.txt ${field} holds a line break`);
  const trimmed = value.trim();
  if (!pattern.test(trimmed))
    throw new TypeError(`A security.txt ${field} is not valid: ${trimmed}`);
  return trimmed;
}

/**
 * `Expires` as RFC 3339 in UTC, without the milliseconds a reader does not need.
 *
 * @throws TypeError when `date` is not a real date.
 */
function expiry(date: Date): string {
  if (Number.isNaN(date.getTime()))
    throw new TypeError("A security.txt expiry is not a valid date");
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

/**
 * The text of `security.txt`.
 *
 * @example
 * securityTxt({
 *   contact: ["mailto:security@acme.test"],
 *   expires: new Date("2027-06-01T00:00:00Z"),
 *   preferredLanguages: ["en", "ar"],
 * });
 * // "Contact: mailto:security@acme.test\nExpires: 2027-06-01T00:00:00Z\nPreferred-Languages: en, ar\n"
 * @throws TypeError when there is no contact, a value holds a line break or has the wrong scheme, or the expiry is
 *         not a date.
 */
export function securityTxt(input: SecurityTxt): string {
  if (input.contact.length === 0) throw new TypeError("A security.txt needs at least one contact");
  const lines = input.contact.map((uri) => `Contact: ${checked("contact", uri, CONTACT)}`);
  lines.push(`Expires: ${expiry(input.expires)}`);
  // The optional web-URI fields, in the order RFC 9116 section 2.5 lists them.
  const web: readonly (readonly [string, readonly string[] | undefined])[] = [
    ["Encryption", input.encryption],
    ["Acknowledgments", input.acknowledgments],
    ["Policy", input.policy],
    ["Hiring", input.hiring],
  ];
  for (const [field, values] of web)
    for (const uri of values ?? []) lines.push(`${field}: ${checked(field, uri, HTTPS)}`);
  const languages = (input.preferredLanguages ?? []).map((tag) =>
    checked("language", tag, LANGUAGE),
  );
  if (languages.length > 0) lines.push(`Preferred-Languages: ${languages.join(", ")}`);
  for (const uri of input.canonical ?? [])
    lines.push(`Canonical: ${checked("Canonical", uri, HTTPS)}`);
  return `${lines.join("\n")}\n`;
}
