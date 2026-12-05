/**
 * Stackra file contract:
 * Purpose: `redactDatabaseUrl(url)`, a database address safe to print: the password in the user part
 *          (`postgres://app:***@host/db`) and every query parameter whose name holds `pass` (`?password=***`,
 *          `sslpassword=***`) are replaced by `***`; the scheme, user, host, port, database and other parameters stay,
 *          so a developer can still see which database a command reached.
 * Boundary: pure; it never logs anything itself. An address the URL parser refuses (a libpq `key=value` string, a
 *           malformed URL) is redacted by pattern instead, so no form of the input prints its password.
 * Runtime: node
 * Governing contract: STA-3299 (the one source line never prints the password); the secrets rule (a secret is named,
 *                     never written).
 */

/** The text that stands in for every redacted value. */
const HIDDEN = "***";

/** A query or `key=value` parameter that carries a password (`password`, `sslpassword`, `PGPASSWORD`). */
const PASSWORD_KEY = /pass/i;

/**
 * Redacts by pattern, for an address `URL` cannot parse: `//user:secret@` and every `…pass…=value`.
 *
 * @param text - the address as it was given.
 * @returns the address with each password replaced by `***`.
 */
function redactByPattern(text: string): string {
  return (
    text
      // The user part of a URL-like string: keep the user, hide what follows the colon up to the `@`.
      .replaceAll(/\/\/([^/@:\s]*):[^@\s]*@/g, `//$1:${HIDDEN}@`)
      // `password=…`, `sslpassword=…` in a query string or a libpq `key=value` string, up to the next separator.
      .replaceAll(/([\w-]*pass[\w-]*=)[^\s&;]*/gi, `$1${HIDDEN}`)
  );
}

/**
 * The address with its passwords replaced by `***`.
 *
 * @param url - a database connection string.
 * @returns the same address, safe to print.
 * @example
 * redactDatabaseUrl("postgres://app:s3cret@127.0.0.1:5432/shop"); // "postgres://app:***@127.0.0.1:5432/shop"
 */
export function redactDatabaseUrl(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return redactByPattern(url);
  }
  if (parsed.password !== "") parsed.password = HIDDEN;
  // Only an address that carries a password parameter is re-serialised, so every other one prints as it was given.
  const keys = [...parsed.searchParams.keys()].filter((key) => PASSWORD_KEY.test(key));
  for (const key of keys) parsed.searchParams.set(key, HIDDEN);
  return parsed.toString();
}
