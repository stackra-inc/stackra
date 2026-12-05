/**
 * Stackra file contract:
 * Purpose: `parseDevPostgresUrl(text, source?)`, checks the address `stackra dev --postgres <url>` (or
 *          `STACKRA_DEV_POSTGRES_URL`) gives and answers its parts (`DevPostgres`). It takes exactly what the engine's
 *          external Postgres driver takes: a `postgres:` or `postgresql:` URL with a host, a user, an optional password,
 *          an optional port (5432) and an optional database (`postgres`), and nothing else.
 * Boundary: pure; throws `CliUsageError` for an address it refuses. The printable form is made before the URL is
 *           parsed (`redactDatabaseUrl` cuts the whole user part by pattern, up to the last `@`), and every refusal
 *           shows only that form, so a password the parser misreads (holding `?`, `/`, `#` or a space, review M2)
 *           never prints; text that does not parse as a URL is not shown at all. A URL with more than one unencoded
 *           `@` is refused before parsing: where its user part ends cannot be told, and a parse could put part of the
 *           password into the host or database, and so into `server`, which is printed and recorded (review N1).
 *           Each refusal says to percent-encode those characters in the password. Query parameters are refused, not dropped: the
 *           engine's driver has no place for them (`sslmode`, `options`), so keeping them would silently change nothing.
 * Runtime: node
 * Governing contract: STA-3294 (question 10: the four daemon settings the spike found; review M2, N1); STA-3299
 *                     (redaction).
 */
import type { DevPostgres } from "#node/dev-postgres/types/dev-postgres.type";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { redactDatabaseUrl } from "#node/functions/redact-database-url.function";

/** The URL schemes Postgres clients accept. */
const SCHEMES = new Set(["postgres:", "postgresql:"]);

/** Postgres's own port, when the URL names none. */
const DEFAULT_PORT = 5432;

/** The database every Postgres server has, when the URL names none. */
const DEFAULT_DATABASE = "postgres";

/** The shape every refusal shows, so the fix is in the same line. */
const SHAPE =
  "postgresql://<user>:<password>@<host>:<port>/<database>, with @ : / ? # and spaces in the password percent-encoded";

/**
 * A URL part, percent-decoded, or the part as written when it does not decode.
 *
 * @param part - a user, password or path segment from the URL parser.
 * @returns the decoded text.
 */
function decoded(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

/**
 * The checked dev Postgres address.
 *
 * @param text - the address as given.
 * @param source - how it was given, for the messages (`--postgres` or the variable's name).
 * @returns its parts and its printable `server` form.
 * @throws CliUsageError when the address is not a Postgres URL with a host and a user, or carries parameters.
 * @example
 * parseDevPostgresUrl("postgresql://postgres:pw@127.0.0.1:55432/postgres").server;
 * // "postgresql://127.0.0.1:55432/postgres"
 */
export function parseDevPostgresUrl(text: string, source = "--postgres"): DevPostgres {
  // The only form any message shows, made before the parser can misread where the user part ends (review M2).
  const shown = redactDatabaseUrl(text);
  const refuse = (why: string): never => {
    throw new CliUsageError(`${source}: ${why}: ${shown} (expected ${SHAPE})`);
  };
  // Two unencoded `@`: the user part's end is ambiguous, so nothing parsed from it may be printed or kept (N1).
  if (text.split("@").length > 2) refuse("more than one @");
  let parsed: URL;
  try {
    parsed = new URL(text);
  } catch {
    // Not a URL: its user part cannot be found, so none of it is echoed.
    throw new CliUsageError(`${source}: not a URL (expected ${SHAPE})`);
  }
  if (!SCHEMES.has(parsed.protocol)) refuse("not a Postgres URL");
  if (parsed.hostname === "") refuse("no host");
  if (parsed.username === "") refuse("no user");
  // The engine's driver takes the host, the login and one database name; a parameter would be silently lost.
  if (parsed.search !== "" || parsed.hash !== "")
    refuse("the engine takes no parameters; drop everything after the database name");
  const path = decoded(parsed.pathname.replace(/^\//, ""));
  if (path.includes("/")) refuse("one database name only");
  const port = parsed.port === "" ? DEFAULT_PORT : Number(parsed.port);
  const database = path === "" ? DEFAULT_DATABASE : path;
  return {
    url: text,
    host: parsed.hostname,
    port,
    user: decoded(parsed.username),
    password: decoded(parsed.password),
    database,
    server: `postgresql://${parsed.hostname}:${port}/${encodeURIComponent(database)}`,
  };
}
