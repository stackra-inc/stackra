/**
 * Stackra file contract:
 * Purpose: `serviceAccountNameOf(key, environment)`, the user name of a calling service's ZITADEL service account in one
 *          environment: `svc.<product>.<member>.<environment>` (`svc.pay.payments.production`), so each environment
 *          has its own account and key, and the name is found again on every run instead of being stored.
 * Boundary: pure. The dots keep it unambiguous: no part of a `<product>.<member>` key or an environment name holds one.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (decision 3); STA-3586.
 */

/**
 * The service account's user name.
 *
 * @param key - the calling service, `<product>.<member>` (`pay.payments`).
 * @param environment - the runway environment (`production`).
 * @example
 * serviceAccountNameOf("pay.payments", "production"); // "svc.pay.payments.production"
 */
export function serviceAccountNameOf(key: string, environment: string): string {
  return `svc.${key}.${environment}`;
}
