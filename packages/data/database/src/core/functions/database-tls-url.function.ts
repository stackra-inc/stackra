/**
 * Stackra file contract:
 * Purpose: `databaseTlsUrl(url, tls, environment)`, the connection string a deployed service connects with: TLS that
 *          verifies the server's certificate and host name (`sslmode=verify-full`), against the cluster CA when
 *          `DatabaseConfig.tls.rootCert` names one (STA-3977, F8 of the 9 December security audit).
 * Boundary: internal to `PostgresDatabaseDriver.connect`; pure. In `dev` and `test` the string is kept as it is (a
 *           local Postgres has no TLS), except that a configured CA is added. In a deployed environment
 *           (`isDeployedEnvironment`: `preview`, `staging`, `production`):
 *           - a string that names no `sslmode` (which `pg` connects in clear) gets `verify-full`;
 *           - `prefer`, `require` and `verify-ca` become `verify-full`. `pg` already reads them as `verify-full`, and
 *             writing it out keeps that meaning when `pg` adopts libpq's weaker reading;
 *           - `disable`, `allow` and `no-verify`, and `uselibpqcompat=true` with anything weaker than `verify-full`,
 *             are refused. Each is a written choice not to check the server, so boot fails rather than guessing.
 *           The URL is a secret, so an error never quotes it. The Workers target's Hyperdrive driver does not come
 *           here: Hyperdrive holds the origin's TLS setting.
 * Runtime: node
 * Governing contract: ADR 0544 (decision 7: TLS to the cluster); ADR 0541 (amendment of 2026-12-09: a deployed
 *                     environment refuses what is safe only on a developer machine); ADR 0173 (the connection string is
 *                     a secret); STA-3977 (F8).
 */
import { isDeployedEnvironment } from "@stackra/config";
import type { StackraEnvironment } from "@stackra/config";

import type { DatabaseTls } from "#core/types/database-tls.type";

/** The `sslmode` values that skip the server check outright: refused in a deployment. */
const UNVERIFIED = new Set(["disable", "allow", "no-verify"]);

/**
 * The connection string with verified TLS for `environment`.
 *
 * @param url - the runtime's connection string.
 * @param tls - `DatabaseConfig.tls`; absent keeps the process's trust store.
 * @param environment - `DatabaseConfig.environment`; absent is treated as a developer machine.
 * @throws TypeError when `url` is not a URL, or a deployed `url` turns the server check off.
 * @example
 * databaseTlsUrl("postgresql://app@db.internal/pay?sslmode=require", { rootCert: "/etc/pki/ca.crt" }, "production");
 * // "postgresql://app@db.internal/pay?sslmode=verify-full&sslrootcert=%2Fetc%2Fpki%2Fca.crt"
 */
export function databaseTlsUrl(
  url: string,
  tls: DatabaseTls | undefined,
  environment: StackraEnvironment | undefined,
): string {
  const deployed = environment !== undefined && isDeployedEnvironment(environment);
  const rootCert = tls?.rootCert ?? "";
  if (!deployed && rootCert === "") return url;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    // a URL error quotes its input, which holds the password: name the problem only
    throw new TypeError("The database connection string is not a URL");
  }
  // `user:password@host` parses as a URL whose scheme is `user:`; only a Postgres URL is a connection string
  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:")
    throw new TypeError("The database connection string is not a URL");
  const params = parsed.searchParams;
  if (deployed) {
    const mode = params.get("sslmode");
    const libpq = params.get("uselibpqcompat") === "true";
    if (mode !== null && (UNVERIFIED.has(mode) || (libpq && mode !== "verify-full")))
      throw new TypeError(
        `The database connection string sets sslmode=${mode}${libpq ? " with uselibpqcompat" : ""}, ` +
          `which does not verify the server, so ${environment} refuses it: use sslmode=verify-full (STA-3977)`,
      );
    params.set("sslmode", "verify-full");
  }
  if (rootCert !== "" && !params.has("sslrootcert")) params.set("sslrootcert", rootCert);
  return parsed.toString();
}
