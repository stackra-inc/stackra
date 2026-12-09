/**
 * Stackra file contract:
 * Purpose: `deployConfirmation(root, environment)`, the words a deploy of `environment` needs in `--confirm` before it
 *          writes Figentra Data changes (ADR 0544 decision 8, STA-3842): `<project>-<environment>` (`pay-staging`),
 *          typed by the owner, so a confirmation meant for one project or environment never applies to another.
 * Boundary: pure; the root runway's `project` and the environment's name only. Checking the flag against it is the
 *           deploy command's; a deploy without it never writes data.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 8); ADR 0468 (production also waits on the environment's approval).
 */
import type { RootRunway } from "#core/types/root-runway.type";

/**
 * The confirmation words of `environment`.
 *
 * @example
 * deployConfirmation(root, "staging"); // "pay-staging" when the root runway's project is pay
 */
export function deployConfirmation(root: Pick<RootRunway, "project">, environment: string): string {
  return `${root.project}-${environment}`;
}
