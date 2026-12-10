/**
 * Stackra file contract:
 * Purpose: `vaultApiBase(value, variable)`, the vault's API root as the Infisical drivers call it: the job variable's
 *          URL without a trailing slash, refused unless it is `https://` (plain `http://` only on a loopback host, a
 *          vault on the developer's own machine), because the machine identity's secret and every value written
 *          travel to it (STA-3977, F9 of the 9 December security audit).
 * Boundary: pure. The error names the variable, never its value. Both `InfisicalVaultWriterDriver` and
 *           `InfisicalVaultProvisionerDriver` read their root through it, so neither can drift.
 * Runtime: node
 * Governing contract: ADR 0544 (decision 7); ADR 0173 (secrets are names); STA-3977 (F9).
 */
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";

/** The hosts a vault may be reached over plain http on: the developer's own machine only. */
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * The API root of the vault `value` names.
 *
 * @param value - the job variable's value.
 * @param variable - the variable's name, for the error.
 * @throws RunwayUnresolvedError when `value` is not an https URL (or http on a loopback host).
 * @example
 * vaultApiBase("https://vault.figentra.com/", "INFISICAL_API_URL"); // "https://vault.figentra.com"
 */
export function vaultApiBase(value: string, variable: string): string {
  const base = value.replace(/\/$/, "");
  let url: URL | undefined;
  try {
    url = new URL(base);
  } catch {
    url = undefined;
  }
  const https = url?.protocol === "https:";
  const local = url?.protocol === "http:" && LOOPBACK.has(url.hostname);
  // the identity's secret and every written value travel to this URL: never in clear off the machine
  if (!https && !local)
    throw new RunwayUnresolvedError(
      `${variable} must be an https:// URL (plain http only for localhost), so the vault's credentials and values are never sent in clear`,
    );
  return base;
}
