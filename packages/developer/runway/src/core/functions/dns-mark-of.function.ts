/**
 * Stackra file contract:
 * Purpose: `dnsMarkOf(project, environment)`, the comment that marks a DNS record as Runway's for one project and
 *          environment (`managed-by: runway figentra/staging`, STA-3856).
 * Boundary: pure; names only.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import { RUNWAY_DNS } from "#core/constants/runway-dns.constant";

/**
 * The mark of `project` in `environment`.
 *
 * @example
 * dnsMarkOf("figentra", "staging"); // "managed-by: runway figentra/staging"
 */
export function dnsMarkOf(project: string, environment: string): string {
  return `${RUNWAY_DNS.markPrefix} ${project}/${environment}`;
}
