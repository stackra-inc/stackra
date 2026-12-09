/**
 * Stackra file contract:
 * Purpose: `deployedEnvironmentsOf(root)`, the environments a product deploys to: the ones its root runway declares
 *          besides `dev` (`preview`, `staging`, `production`), or production alone when it declares none, as the other
 *          production checks read a root with no `environments`. Read by the visitor signing key checks (STA-3968).
 * Boundary: pure; names only.
 * Runtime: isomorphic
 * Governing contract: ADR 0170 (decision 5: the four environments); STA-3968.
 */
import { RunwayEnvironment } from "#core/enums/runway-environment.enum";
import type { RootRunway } from "#core/types/root-runway.type";

/** The environments a product deploys to: every one but `dev`, which runs on the developer's machine. */
const DEPLOYED: readonly string[] = [
  RunwayEnvironment.Preview,
  RunwayEnvironment.Staging,
  RunwayEnvironment.Production,
];

/** The deployed environments `root` declares; production alone when it declares none. */
export function deployedEnvironmentsOf(root: Pick<RootRunway, "environments">): string[] {
  const declared = Object.keys(root.environments);
  return declared.length === 0
    ? [RunwayEnvironment.Production]
    : DEPLOYED.filter((environment) => declared.includes(environment));
}
