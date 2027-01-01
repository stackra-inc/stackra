/**
 * Stackra file contract:
 * Purpose: `applyData(declared, live, ports, options)`, `runway data apply` (ADR 0544 decision 8): plans first and,
 *          when the plan is not refused, runs every step in apply order through the ports: server settings through the
 *          cluster layer (self-hosted only; a restart-only setting is scheduled in the maintenance window); then, per
 *          database, the database, its schemas, its extensions (each checked against the cluster's allowlist), its role
 *          groups and alternates, grants and default privileges; then credentials (the first password of every login
 *          group that has none, and a rotation of each kind in `options.rotate`); then Hyperdrive, whose repair (a
 *          missing configuration, or one found with caching on or a different origin) rotates the `hd` role so the
 *          configuration is written with a fresh password. For Neon clusters, resolves the direct endpoint hostname
 *          from the cluster layer before ensuring Hyperdrive.
 * Boundary: a refused plan writes nothing and answers `applied: false`. Every step is the ports' idempotent `ensure…`,
 *           so a re-run on an unchanged declaration answers `unchanged` throughout and rotates nothing. Each outcome and
 *           rotation carries names only; passwords stay inside the provisioner and `rotateDataLogin`.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 5 to 10, "Enforcement"; proposed, STA-3616); ADR 0542 (decision 3); ADR 0238.
 */
import { DataChangeKind } from "#core/enums/data-change-kind.enum";
import { DataRoleKind } from "#core/enums/data-role-kind.enum";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { planData } from "#core/functions/plan-data.function";
import { declaredSpecs } from "#core/functions/declared-specs.function";
import { rotateDataLogin } from "#core/functions/rotate-data-login.function";
import type { DataApplyReport } from "#core/types/data-apply-report.type";
import type { DataDeclaration } from "#core/types/data-declaration.type";
import type { DataLive } from "#core/types/data-live.type";
import type { DataPorts } from "#core/types/data-ports.type";
import type { DataSpecs } from "#core/types/data-specs.type";
import type { EnsureOutcome } from "#core/types/ensure-outcome.type";
import type { HyperdriveRef } from "#core/types/hyperdrive-ref.type";
import type { RotationRecord } from "#core/types/rotation-record.type";
import type { SettingChange } from "#core/types/setting-change.type";

/** True when the live Hyperdrive configuration of `specs` is missing or differs from the declaration. */
function hyperdriveNeedsRepair(specs: DataSpecs, live: DataLive): boolean {
  if (specs.hyperdrive === undefined) return false;
  const found = live.hyperdrive[specs.hyperdrive.name];
  return (
    found === undefined ||
    found === null ||
    found.caching ||
    (specs.hyperdrive.originHost !== "" && found.originHost !== specs.hyperdrive.originHost) ||
    found.database !== specs.hyperdrive.database ||
    found.originConnectionLimit !== specs.hyperdrive.originConnectionLimit
  );
}

/**
 * Applies `declared` against `live`.
 *
 * @param options.rotate - login kinds to rotate even when they already hold a password (`runway data apply --rotate app`).
 * @param options.log - one line per step, names only.
 * @throws RunwayUnresolvedError when the plan changes a server setting and no cluster driver is given.
 * @example
 * const live = await readDataLive(declared, ports);
 * const report = await applyData(declared, live, ports);
 * if (!report.applied) for (const problem of report.plan.problems) console.error(problem);
 */
export async function applyData(
  declared: DataDeclaration,
  live: DataLive,
  ports: DataPorts,
  options: {
    readonly rotate?: readonly DataRoleKind[];
    readonly log?: (line: string) => void;
  } = {},
): Promise<DataApplyReport> {
  const plan = planData(declared, live);
  const outcomes: (EnsureOutcome & { readonly target: string })[] = [];
  const rotations: RotationRecord[] = [];
  const hyperdrive: HyperdriveRef[] = [];
  const pendingRestart: string[] = [];
  if (plan.refused)
    return { plan, applied: false, outcomes, rotations, hyperdrive, pendingRestart };
  const log = options.log ?? (() => undefined);
  const record = (target: string, outcome: EnsureOutcome): void => {
    outcomes.push({ ...outcome, target });
    if (outcome.status !== "unchanged") log(`${outcome.status} ${target}`);
  };
  const { cluster } = declared;

  // 1. Server settings, through Patroni's dynamic configuration (self-hosted only).
  if (cluster.driver !== "neon") {
    const changes: SettingChange[] = plan.lines
      .filter((line) => line.step === "settings")
      .map((line) => {
        const name = line.target.replace(/^setting /, "");
        const from = live.cluster?.settings[name];
        return {
          name,
          ...(from === undefined ? {} : { from }),
          to: String(cluster.settings.overrides[name]),
          context: line.kind === DataChangeKind.RestartRequired ? "restart" : "reload",
        };
      });
    if (changes.length > 0) {
      if (ports.cluster === undefined)
        throw new RunwayUnresolvedError(
          `cluster ${cluster.key}: ${changes.length} server setting(s) change, which needs the cluster driver`,
        );
      const settled = await ports.cluster.applySettings(cluster, changes);
      for (const name of settled.applied) log(`altered setting ${name}`);
      pendingRestart.push(...settled.pendingRestart);
      if (settled.pendingRestart.length > 0)
        record(
          `cluster ${cluster.key} restart`,
          await ports.cluster.scheduleRestart(cluster, cluster.maintenance),
        );
    }
  }

  let resolvedEndpointHost = live.cluster?.endpointHost;

  for (const rawSpecs of declaredSpecs(declared)) {
    const name = rawSpecs.database.database;
    // 2. The database, its schemas and extensions.
    record(`database ${name}`, await ports.provisioner.ensureDatabase(rawSpecs.database));
    for (const schema of rawSpecs.schemas)
      record(`schema ${name}.${schema.schema}`, await ports.provisioner.ensureSchema(schema));
    for (const extension of rawSpecs.extensions)
      record(
        `extension ${name}.${extension.name}`,
        await ports.provisioner.ensureExtension(extension, cluster.extensions.allowlist),
      );
    // 3. Roles, then 4. grants, default privileges and lock-down.
    for (const role of rawSpecs.roles)
      record(`role ${role.role}`, await ports.provisioner.ensureRole(role));
    record(`grants ${name}`, await ports.provisioner.grant(rawSpecs.grant));

    // For managed clusters (Neon), resolve the direct endpoint host after database ensure in case the project was just created.
    if (
      cluster.driver === "neon" &&
      rawSpecs.hyperdrive !== undefined &&
      rawSpecs.hyperdrive.originHost === "" &&
      (resolvedEndpointHost === undefined || resolvedEndpointHost === "") &&
      ports.cluster !== undefined
    ) {
      const inspected = await ports.cluster.inspect(cluster);
      resolvedEndpointHost = inspected.endpointHost;
    }

    const specs: DataSpecs =
      rawSpecs.hyperdrive !== undefined &&
      rawSpecs.hyperdrive.originHost === "" &&
      resolvedEndpointHost !== undefined &&
      resolvedEndpointHost !== ""
        ? {
            ...rawSpecs,
            hyperdrive: { ...rawSpecs.hyperdrive, originHost: resolvedEndpointHost },
          }
        : rawSpecs;

    // 5. Credentials: a first password where none is set, and the rotations asked for; 6. Hyperdrive with `hd`.
    const state = live.databases[name];
    const repairHyperdrive = hyperdriveNeedsRepair(specs, live);
    for (const login of specs.logins) {
      const role = specs.roles.find((entry) => entry.role === login.role);
      const armed =
        role?.alternates.some(
          (alternate) =>
            state?.roles.find((entry) => entry.name === alternate)?.hasPassword === true,
        ) === true;
      const wanted =
        !armed ||
        options.rotate?.includes(login.kind) === true ||
        (login.kind === DataRoleKind.Hd && repairHyperdrive);
      if (!wanted) continue;
      const done = await rotateDataLogin(specs, login, ports);
      rotations.push(done.rotation);
      log(
        `rotated ${login.role} -> ${done.rotation.vaultPath} (${done.rotation.names.join(", ")})`,
      );
      if (done.hyperdrive !== undefined) {
        hyperdrive.push(done.hyperdrive);
        log(`ensured hyperdrive ${done.hyperdrive.name} (caching off)`);
      }
    }
  }
  return { plan, applied: true, outcomes, rotations, hyperdrive, pendingRestart };
}
