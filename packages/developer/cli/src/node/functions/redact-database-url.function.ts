/**
 * Stackra file contract:
 * Purpose: `redactDatabaseUrl(url)`, a database address safe to print: the whole user part (`postgres://***@host/db`,
 *          user and password together, whatever characters they hold) and every query parameter whose name holds
 *          `pass` (`?password=***`, `sslpassword=***`) are replaced by `***`; the scheme, host, port, database and
 *          other parameters stay, so a developer can still see which database a command reached.
 * Boundary: pure; it never logs anything itself. Any address with an `@` after `scheme://` is redacted by pattern,
 *           before the URL parser sees it: a password holding `/`, `?` or `#` can make the parser end the user part
 *           early and read the rest as a path, query or fragment (`postgres://u:2024?Spring@host` parses as host `u`,
 *           port 2024, no user), which would leave the password in the text (STA-3294 review M2). An address the URL
 *           parser refuses (a libpq `key=value` string, a
 *           malformed URL such as a password with a space) has its whole user part, everything between `//` and the
 *           last `@`, replaced by `***`, and every password parameter's whole value (quoted or not) too, so no part of
 *           a password of any characters prints (review L2).
 * Runtime: node
 * Governing contract: STA-3299 (the one source line never prints the password); the secrets rule (a secret is named,
 *                     never written); STA-3294 (review M2: passwords the URL parser misreads).
 */

/** The text that stands in for every redacted value. */
const HIDDEN = "***";

/** A URL-like string with a user part: an `@` anywhere after `scheme://`. */
const RAW_USER_PART = /^[a-z][\w+.-]*:\/\/.*@/is;

/** A query or `key=value` parameter that carries a password (`password`, `sslpassword`, `PGPASSWORD`). */
const PASSWORD_KEY = /pass/i;

/**
 * Redacts an address `URL` cannot parse: the whole user part and every `…pass…=value`.
 *
 * @param text - the address as it was given.
 * @returns the address with the user part and each password replaced by `***`.
 */
function redactUnparsed(text: string): string {
  return (
    text
      // The whole user part of a URL-like string: everything after `scheme://` up to the last `@`, whatever it holds.
      .replace(/^([a-z][\w+.-]*:\/\/).*@/is, `$1${HIDDEN}@`)
      // `password=…` in a query or a libpq string: a quoted value whole (spaces and escapes included), else up to a
      // separator.
      .replaceAll(
        /([\w-]*pass[\w-]*\s*=\s*)(?:'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|[^\s&;]*)/gi,
        `$1${HIDDEN}`,
      )
  );
}

/**
 * The address with its passwords replaced by `***`.
 *
 * @param url - a database connection string.
 * @returns the same address, safe to print.
 * @example
 * redactDatabaseUrl("postgres://app:s3cret@127.0.0.1:5432/shop"); // "postgres://***@127.0.0.1:5432/shop"
 */
export function redactDatabaseUrl(url: string): string {
  // A user part is cut by pattern first, up to the last `@`: the parser may misread where it ends (review M2).
  if (RAW_USER_PART.test(url)) return redactUnparsed(url);
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return redactUnparsed(url);
  }
  // No user part is left here (it was cut above); a password can still travel as a query parameter.
  // Only an address that carries a password parameter is re-serialised, so every other one prints as it was given.
  const keys = [...parsed.searchParams.keys()].filter((key) => PASSWORD_KEY.test(key));
  for (const key of keys) parsed.searchParams.set(key, HIDDEN);
  return parsed.toString();
}
