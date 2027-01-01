/**
 * Stackra file contract:
 * Purpose: `deployData(options, portsOf?)`, the data step of `stackra deploy --env <environment>` (ADR 0544 decision 8,
 *          STA-3842), run before the deploy ships anything:
 *          1. it resolves every data target of the environment (`dataTargetsOf`: one per Figentra Data cluster that its
 *             `engine: figentra-data` resources name) and checks, before any cluster is read, that the job can read
 *             each one: the cluster's admin URL, and a Hyperdrive driver when a database declares Hyperdrive;
 *          2. it plans each target against the live cluster, as `runway data plan` does (`readDataLive`, `planData`;
 *             read only), and lists it as the deploy lists a target: `<environment>/data/<cluster> → figentra-data`,
 *             then the plan's lines (`dataPlanLines`);
 *          3. it stops the deploy before any write when a plan is refused, or when a plan has changes the owner has
 *             not confirmed (`--confirm <project>-<environment>`, `deployConfirmation`), so the rest ships only when
 *             the data plan is empty;
 *          4. with the confirmation, it applies each changed target in order (`applyData`, idempotent), and the deploy
 *             ships after it.
 *          A dry run plans, writes nothing and stops only on a refused plan. A dry run whose job cannot read a cluster
 *          lists the declared databases, roles and extensions instead, and one without a Hyperdrive driver says its
 *          Hyperdrive lines were not read; a deploy refuses both before it reads anything.
 * Boundary: every target is planned before anything is written. Lines name objects, settings and vault paths, never a
 *           value: the drivers `dataPortsOf` builds read credentials by name from `options.env`, as for `runway data`.
 *           An environment with no `figentra-data` resource reads nothing and lets the deploy ship. The deploy lock,
 *           the environment's approval and shipping the other targets are the caller's.
 * Runtime: node
 * Governing contract: ADR 0544 (decision 8); ADR 0352 (decisions 3 and 6); ADR 0468; ADR 0173.
 */
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { applyData } from "#core/functions/apply-data.function";
import { dataTargetsOf } from "#core/functions/data-targets-of.function";
import { declaredSpecs } from "#core/functions/declared-specs.function";
import { deployConfirmation } from "#core/functions/deploy-confirmation.function";
import { planData } from "#core/functions/plan-data.function";
import { readDataLive } from "#core/functions/read-data-live.function";
import type { DataCluster } from "#core/types/data-cluster.type";
import type { DataDeclaration } from "#core/types/data-declaration.type";
import type { DataLive } from "#core/types/data-live.type";
import type { DataPlan } from "#core/types/data-plan.type";
import type { DataSpecs } from "#core/types/data-specs.type";
import type { DataTarget } from "#core/types/data-target.type";
import { dataPlanLines } from "#node/functions/data-plan-lines.function";
import { dataPortsOf } from "#node/functions/data-ports-of.function";
import { readDataDeclaration } from "#node/functions/read-data-declaration.function";
import type { DataRunPorts } from "#node/types/data-run-ports.type";
import type { DeployDataOptions } from "#node/types/deploy-data-options.type";
import type { DeployDataOutcome } from "#node/types/deploy-data-outcome.type";
import type { DeployDataReport } from "#node/types/deploy-data-report.type";

/** A target the job can read: its declaration and its drivers. */
interface Readable {
  readonly target: DataTarget;
  readonly declared: DataDeclaration;
  readonly ports: DataRunPorts;
  /** The declared Hyperdrive configurations no driver of this job can read (a dry run only). */
  readonly blind: readonly string[];
}

/** A target a dry run cannot read, since the job lacks the cluster's admin URL: its declaration is listed instead. */
interface Unreadable {
  readonly target: DataTarget;
  readonly declared: DataDeclaration;
  /** Why the live cluster is not read. */
  readonly unread: string;
}

/** A target planned against its live cluster, kept for the apply. */
interface Planned {
  readonly target: DataTarget;
  readonly declared: DataDeclaration;
  readonly ports: DataRunPorts;
  readonly live: DataLive;
  readonly plan: DataPlan;
}

/** The Hyperdrive driver's job variables, as `dataPortsOf` reads them, for a refusal. */
const HYPERDRIVE_VARIABLES = "CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID";

/** One declared database, as a dry run that cannot read the cluster lists it. */
function declaredLine(specs: DataSpecs): string {
  const roles = specs.roles.filter((role) => role.enabled).map((role) => role.kind);
  const extensions = specs.extensions.map((extension) => extension.name);
  const hyperdrive = specs.hyperdrive === undefined ? "" : `; hyperdrive ${specs.hyperdrive.name}`;
  return `database ${specs.database.database}: roles ${roles.join(", ")}; extensions ${extensions.length === 0 ? "none" : extensions.join(", ")}${hyperdrive}`;
}

/** The outcome of `target` with `status` and `detail`. */
function outcomeOf(
  target: DataTarget,
  status: DeployDataOutcome["status"],
  detail: string,
  extra: Pick<DeployDataOutcome, "plan" | "report"> = {},
): DeployDataOutcome {
  return {
    target: target.id,
    cluster: target.cluster,
    resources: target.resources,
    status,
    detail,
    ...extra,
  };
}

/** The ids of `entries`, for a stop sentence. */
const idsOf = (entries: readonly Planned[]): string =>
  entries.map((entry) => entry.target.id).join(", ");

/** The stop sentence of refused plans. */
const refusedStop = (entries: readonly Planned[]): string =>
  `data: the plan of ${idsOf(entries)} is refused, so the deploy writes and ships nothing`;

/**
 * Resolves one target: its declaration and the drivers that read it. A deploy refuses here, before any cluster is
 * read, when the job lacks what the plan reads.
 */
function resolve(
  target: DataTarget,
  options: DeployDataOptions,
  env: Readonly<Record<string, string | undefined>>,
  portsOf: (cluster: DataCluster) => DataRunPorts,
): Readable | Unreadable {
  const declared = readDataDeclaration(options.repository, {
    cluster: target.cluster,
    environment: options.environment,
    runway: options.runway,
  });
  const adminUrl = declared.cluster.driver === "neon" ? declared.cluster.apiKey : declared.cluster.admin.secrets.adminUrl;
  if ((env[adminUrl] ?? "") === "") {
    if (!options.dryRun)
      throw new RunwayUnresolvedError(
        `${target.id}: ${adminUrl} is not set in this job; the deploy plans every data target before it ships anything`,
      );
    return { target, declared, unread: `${adminUrl} is not set in this job` };
  }
  const ports = portsOf(declared.cluster);
  // Without a Hyperdrive driver the plan cannot see a configuration that exists, and would list it as new.
  const blind =
    ports.hyperdrive !== undefined
      ? []
      : declaredSpecs(declared).flatMap((specs) =>
          specs.hyperdrive === undefined ? [] : [specs.hyperdrive.name],
        );
  if (blind.length > 0 && !options.dryRun)
    throw new RunwayUnresolvedError(
      `${target.id}: hyperdrive ${blind.join(", ")} cannot be read without the Hyperdrive driver (${HYPERDRIVE_VARIABLES}); the deploy plans every data target before it ships anything`,
    );
  return { target, declared, ports, blind };
}

/**
 * Plans the environment's data targets and, when the owner confirmed, applies them.
 *
 * @param portsOf - builds the drivers of a cluster (`dataPortsOf` over `options.env` by default; a test passes memory
 *                  drivers).
 * @throws RunwayInvalidError when a `figentra-data` resource or a cluster file is invalid or missing.
 * @throws RunwayUnresolvedError on a deploy whose job lacks a cluster's admin URL, or the Hyperdrive driver a declared
 *         Hyperdrive configuration needs, before any cluster is read; or when a driver lacks a credential the apply
 *         needs (the vault identity).
 * @example
 * const data = await deployData({ repository, runway: root, environment: "staging", confirmed: false, dryRun: false, log });
 * if (data.stop !== undefined) console.log(data.stop); // nothing was written; ship nothing
 */
export async function deployData(
  options: DeployDataOptions,
  portsOf: (cluster: DataCluster) => DataRunPorts = (cluster) =>
    dataPortsOf(cluster, options.env ?? process.env),
): Promise<DeployDataReport> {
  const { environment, log } = options;
  const env = options.env ?? process.env;
  const confirmation = deployConfirmation(options.runway, environment);

  // 1. Every target is resolved, and the job's access checked, before any cluster is read.
  const resolved = dataTargetsOf(options.runway, environment).map((target) =>
    resolve(target, options, env, portsOf),
  );

  // 2. Every target is planned, read only, before anything is written.
  const planned: Planned[] = [];
  const dryRun: DeployDataOutcome[] = [];
  for (const entry of resolved) {
    const { target, declared } = entry;
    log(`${target.id} → figentra-data`);
    if ("unread" in entry) {
      for (const specs of declaredSpecs(declared)) log(`  ${declaredLine(specs)}`);
      log(`  not planned: ${entry.unread}, so the live cluster was not read`);
      dryRun.push(outcomeOf(target, "unread", `not planned: ${entry.unread}`));
      continue;
    }
    const { ports, blind } = entry;
    const live = await readDataLive(declared, ports);
    const plan = planData(declared, live);
    for (const line of dataPlanLines(plan)) log(`  ${line}`);
    if (blind.length > 0)
      log(
        `  hyperdrive ${blind.join(", ")} not read: no Hyperdrive driver in this job (${HYPERDRIVE_VARIABLES}), so the plan lists each as new`,
      );
    planned.push({ target, declared, ports, live, plan });
    if (!options.dryRun) continue;
    if (plan.refused)
      dryRun.push(outcomeOf(target, "refused", `${plan.problems.length} problem(s)`, { plan }));
    else if (plan.lines.length === 0)
      dryRun.push(outcomeOf(target, "unchanged", "no changes", { plan }));
    else {
      log(`  a deploy writes these only with --confirm ${confirmation}`);
      dryRun.push(outcomeOf(target, "planned", `${plan.lines.length} change(s) planned`, { plan }));
    }
  }
  const refused = planned.filter((entry) => entry.plan.refused);
  if (options.dryRun)
    return { outcomes: dryRun, ...(refused.length === 0 ? {} : { stop: refusedStop(refused) }) };

  // 3. A refused plan, or changes the owner has not confirmed, stop the deploy before any write.
  const changed = planned.filter((entry) => entry.plan.lines.length > 0);
  if (refused.length > 0 || (changed.length > 0 && !options.confirmed)) {
    const outcomes = planned.map(({ target, plan }) =>
      plan.refused
        ? outcomeOf(target, "refused", `${plan.problems.length} problem(s)`, { plan })
        : plan.lines.length === 0
          ? outcomeOf(target, "unchanged", "no changes", { plan })
          : outcomeOf(
              target,
              "waiting",
              `${plan.lines.length} change(s) wait for --confirm ${confirmation}`,
              { plan },
            ),
    );
    const count = changed.reduce((sum, entry) => sum + entry.plan.lines.length, 0);
    return {
      outcomes,
      stop:
        refused.length > 0
          ? refusedStop(refused)
          : `data: ${count} change(s) on ${idsOf(changed)} wait for --confirm ${confirmation}, so the deploy writes and ships nothing`,
    };
  }

  // 4. The confirmed changes, target by target, in order.
  const outcomes: DeployDataOutcome[] = [];
  for (const { target, declared, ports, live, plan } of planned) {
    if (plan.lines.length === 0) {
      outcomes.push(outcomeOf(target, "unchanged", "no changes", { plan }));
      continue;
    }
    log(
      `${target.id}: apply ${plan.lines.length} change(s), confirmed by --confirm ${confirmation}`,
    );
    const report = await applyData(declared, live, ports, { log: (line) => log(`  ${line}`) });
    // `applyData` plans the same declaration against the same live state first, so it cannot refuse what step 3
    // accepted; if it ever does, the step stops here rather than report an apply that wrote nothing.
    if (!report.applied)
      throw new RunwayUnresolvedError(
        `${target.id}: the apply refused a plan the deploy had accepted`,
      );
    for (const name of report.pendingRestart)
      log(`  restart pending: ${name} (scheduled in the maintenance window)`);
    const changes = report.outcomes.filter((outcome) => outcome.status !== "unchanged").length;
    outcomes.push(
      outcomeOf(
        target,
        "applied",
        `${changes} change(s), ${report.rotations.length} credential write(s), ${report.hyperdrive.length} Hyperdrive configuration(s)`,
        { plan, report },
      ),
    );
  }
  return { outcomes };
}
