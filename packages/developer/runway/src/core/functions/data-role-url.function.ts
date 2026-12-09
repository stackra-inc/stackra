/**
 * Stackra file contract:
 * Purpose: `dataRoleUrl(login, user, password)`, the libpq URL one login role's clients use (ADR 0544 decisions 3 and
 *          7): every data node's HAProxy on the role's endpoint port (the pooled `primary` service for `app`, `ro` and
 *          `analytics`; the direct `default` service for `migrator` and `hd`), the live database, and TLS required.
 *          Each HAProxy routes to the current primary, so a client that lists every node survives a node's loss and a
 *          failover without a configuration change. TLS verifies the server (`sslmode=verify-full`, STA-3977 F8 of the
 *          9 December security audit): `pg` already reads `require` that way, and libpq tools then check the cluster
 *          CA and host name too. The `hd` role's URL keeps `sslmode=require`: Hyperdrive reads it as its origin
 *          setting, and `verify-full` there needs a CA certificate uploaded to Cloudflare first (follow-up).
 * Boundary: pure. The answer holds the password: the caller writes it straight to the vault (`VaultWriter`) and never
 *           prints, logs or returns it. User and password are percent-encoded.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 3, 7; proposed, STA-3616); ADR 0473 (decision 3: a direct URL for session
 *                     tools); STA-3977 (F8: verified TLS).
 */
import { DataRoleKind } from "#core/enums/data-role-kind.enum";
import type { DataRoleRef } from "#core/types/data-role-ref.type";

/**
 * The URL of `user` with `password` on `login`'s endpoint.
 *
 * @example
 * dataRoleUrl(appLogin, "pay_production_app_a", password);
 * // postgresql://pay_production_app_a:…@10.0.0.11:5433,10.0.0.12:5433/pay_production?sslmode=verify-full
 */
export function dataRoleUrl(
  login: Pick<DataRoleRef, "database" | "endpoint" | "kind">,
  user: string,
  password: string,
): string {
  const hosts = login.endpoint.hosts.map((host) => `${host}:${login.endpoint.port}`).join(",");
  // Hyperdrive's origin URL stays `require` until the cluster CA is uploaded for it; every other client verifies
  const sslmode = login.kind === DataRoleKind.Hd ? "require" : "verify-full";
  return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${hosts}/${encodeURIComponent(login.database)}?sslmode=${sslmode}`;
}
