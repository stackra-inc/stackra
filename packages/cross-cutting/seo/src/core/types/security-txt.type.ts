/**
 * Stackra file contract:
 * Purpose: `SecurityTxt`, the fields of a site's `/.well-known/security.txt` (RFC 9116): where to report a
 *          vulnerability, until when the file holds, and the optional key, policy, thanks, hiring and language lines.
 * Boundary: a type only; `securityTxt` writes the text and refuses a value that would add a line, and
 *           `securityTxtResponse` serves it. The expiry is a `Date` here: the configuration keeps a number of days
 *           and the response turns it into a date at request time, so the file never goes stale on its own.
 * Runtime: isomorphic
 * Governing contract: RFC 9116; ADR 0301 (the robots and well-known files belong to @stackra/seo).
 */

/** The fields of one `security.txt` file. */
export interface SecurityTxt {
  /**
   * Where to report a vulnerability, most preferred first: `mailto:`, `https://` or `tel:` URIs. RFC 9116 requires
   * at least one.
   */
  readonly contact: readonly string[];
  /** When the file stops being valid. RFC 9116 requires it and recommends less than a year ahead. */
  readonly expires: Date;
  /** `https://` URLs of the keys a reporter encrypts with (an OpenPGP key, usually). */
  readonly encryption?: readonly string[] | undefined;
  /** `https://` URLs of the page that thanks reporters. */
  readonly acknowledgments?: readonly string[] | undefined;
  /** `https://` URLs of the disclosure policy. */
  readonly policy?: readonly string[] | undefined;
  /** `https://` URLs of security job openings. */
  readonly hiring?: readonly string[] | undefined;
  /** Language tags (RFC 5646) a report may be written in, e.g. `en`, `ar`. Written as one comma-separated line. */
  readonly preferredLanguages?: readonly string[] | undefined;
  /** The `https://` URLs this file is served from; the response sets the site's own well-known URL. */
  readonly canonical?: readonly string[] | undefined;
}
