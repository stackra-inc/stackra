/**
 * Stackra file contract:
 * Purpose: `retireData`, disables, after the grace period, each login alternate a rotation replaced (`runway data
 *          rotate --retire`, the nightly job; ADR 0544 decision 9).
 * Boundary: reads through `describe` and writes only `NOLOGIN`; a running connection is never cut before the grace
 *           period ends.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 3, 7, 9; proposed, STA-3616); ADR 0542 (decision 3); ADR 0173.
 */
import { DATA_DEFAULTS } from "#core/constants/data-defaults.constant";
import { declaredSpecs } from "#core/functions/declared-specs.function";
import type { DataDeclaration } from "#core/types/data-declaration.type";
import type { DataPorts } from "#core/types/data-ports.type";
import type { EnsureOutcome } from "#core/types/ensure-outcome.type";

/**
 * Disables each replaced alternate whose grace period is over: where both alternates of a group log in with a
 * password, the one rotated earlier, once the later one is `graceHours` old.
 *
 * @example
 * const retired = await retireData(declared, ports, { now: new Date() });
 */
export async function retireData(
  declared: DataDeclaration,
  ports: Pick<DataPorts, "provisioner">,
  options: { readonly now?: Date; readonly graceHours?: number } = {},
): Promise<(EnsureOutcome & { readonly target: string })[]> {
  const now = options.now ?? new Date();
  const graceMs = (options.graceHours ?? DATA_DEFAULTS.database.rotationGraceHours) * 3_600_000;
  const done: (EnsureOutcome & { readonly target: string })[] = [];
  for (const specs of declaredSpecs(declared)) {
    const { cluster, region, environment, resource, database } = specs.database;
    const state = await ports.provisioner.describe({
      cluster,
      region,
      environment,
      resource,
      database,
    });
    for (const login of specs.logins) {
      const [a, b] = (["a", "b"] as const).map((suffix) =>
        state.roles.find((role) => role.name === `${login.role}_${suffix}`),
      );
      if (a === undefined || b === undefined) continue;
      if (!(a.login && a.hasPassword && b.login && b.hasPassword)) continue;
      const aAt = Date.parse(a.rotatedAt ?? "");
      const bAt = Date.parse(b.rotatedAt ?? "");
      if (Number.isNaN(aAt) || Number.isNaN(bAt)) continue;
      const older = aAt < bAt ? "a" : "b";
      const newer = Math.max(aAt, bAt);
      if (now.getTime() - newer < graceMs) continue;
      const outcome = await ports.provisioner.retireCredentials(login, older);
      done.push({ ...outcome, target: `${login.role}_${older}` });
    }
  }
  return done;
}
