/**
 * Stackra file contract:
 * Purpose: `runData(options, portsOf?)`, the body of `runway data <action>` (ADR 0544 decision 8), Figentra Data's
 *          whole lifecycle as configuration:
 *          - `plan`: live state through the ports, diffed with the declaration (`planData`); writes nothing;
 *          - `apply`: the plan's changes in order, idempotent (`applyData`);
 *          - `drift`: exits 1 when live differs from the declaration, or `--inventory` differs from the rendered one;
 *          - `status`: Patroni's view of the nodes, the backups and each database's connections;
 *          - `render`: the Pigsty inventory and OpenTofu inputs into `--out`; `import`: a deployed inventory read
 *            back into a cluster file (printed), with each field Runway cannot express listed;
 *          - `rotate` (or `rotate --retire` for the nightly retirement); `archive` and `drop` (guarded);
 *          - `migrate` and `seed`: hand-off to `stackra db migrate|seed` with the migrator's direct URL;
 *          - `switchover`, `failover-plan`, `drill` and `restore-plan`.
 * Boundary: every printed line names objects, settings and vault paths, never a value. `migrate` and `seed` read the
 *           migrator URL by its NAME from the job and refuse one that points at the pooled port (migrations never run
 *           through PgBouncer or Hyperdrive). `seed` is refused in production without `--production-safe`. `archive`
 *           and `drop` need `--resource` and `--confirm` repeating the live name, and the drivers refuse them under
 *           deletion protection; `drop` also needs `--final-backup` within the hour. When the cluster has a backups
 *           driver, the time checked is the repository's newest backup (`DatabaseBackups.status`), never the typed
 *           `--final-backup-at`, so a mistyped time cannot drop a database whose last backup is old. The child of
 *           `migrate` and `seed` runs migration code, so it gets the migrator URL and none of the data job's own
 *           credentials (the admin URL, Patroni password, vault identity and Cloudflare token are blanked).
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 4, 7, 8, 9, 11, 12; proposed, STA-3616); ADR 0473 (decision 3); ADR 0542
 *                     (decision 3); ADR 0173.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { stringify } from "yaml";

import { DataRoleKind } from "#core/enums/data-role-kind.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { applyData } from "#core/functions/apply-data.function";
import { dataSecretNames } from "#core/functions/data-secret-names.function";
import { declaredSpecs } from "#core/functions/declared-specs.function";
import { parsePigstyInventory } from "#core/functions/parse-pigsty-inventory.function";
import { planData } from "#core/functions/plan-data.function";
import { readDataLive } from "#core/functions/read-data-live.function";
import { renderDataCluster } from "#core/functions/render-data-cluster.function";
import { retireData } from "#core/functions/retire-data.function";
import { rotateData } from "#core/functions/rotate-data.function";
import type { DataCluster } from "#core/types/data-cluster.type";
import type { DataPlan } from "#core/types/data-plan.type";
import type { DataSpecs } from "#core/types/data-specs.type";
import { DATA_CLUSTERS_FOLDER } from "#node/constants/data-clusters-folder.constant";
import { dataPlanLines } from "#node/functions/data-plan-lines.function";
import { dataPortsOf } from "#node/functions/data-ports-of.function";
import type { DataRunPorts } from "#node/types/data-run-ports.type";
import { readDataDeclaration } from "#node/functions/read-data-declaration.function";
import { runProgram } from "#node/functions/run-program.function";
import type { DataRunOptions } from "#node/types/data-run-options.type";

/** Prints a plan; answers whether it has changes. */
function printPlan(plan: DataPlan, log: (line: string) => void): boolean {
  for (const line of dataPlanLines(plan)) log(line);
  return plan.lines.length > 0;
}

/** The one database `resource` names, or a refusal. */
function onlySpecs(
  specs: readonly DataSpecs[],
  resource: string | undefined,
  action: string,
): DataSpecs {
  if (resource === undefined)
    throw new RunwayInvalidError(`runway data ${action}`, [
      { path: "--resource", message: "is required" },
    ]);
  const found = specs.find((entry) => entry.database.resource === resource);
  if (found === undefined)
    throw new RunwayInvalidError(`runway data ${action}`, [
      {
        path: "--resource",
        message: `${resource} is not a figentra-data database on this cluster`,
      },
    ]);
  return found;
}

/** The data job's own credentials by name, blanked in a migration child: it needs the migrator URL only. */
function jobSecretNames(cluster: DataCluster): string[] {
  return [
    ...(cluster.driver === "neon"
      ? [cluster.apiKey]
      : [
          cluster.admin.secrets.adminUrl,
          ...(cluster.admin.secrets.patroniPassword === undefined
            ? []
            : [cluster.admin.secrets.patroniPassword]),
          ...(cluster.hyperdrive === undefined
            ? []
            : [cluster.hyperdrive.accessClientId, cluster.hyperdrive.accessClientSecret]),
        ]),
    "INFISICAL_CLIENT_ID",
    "INFISICAL_CLIENT_SECRET",
    "CLOUDFLARE_API_TOKEN",
  ];
}

/** The port a URL names, or undefined. */
function portOf(url: string): number | undefined {
  // Only the authority is read; the URL itself (it holds the password) is never printed.
  const match = /@([^/?]+)/.exec(url);
  const port = match?.[1]?.split(",")[0]?.split(":")[1];
  return port === undefined ? undefined : Number(port);
}

/**
 * Runs one `runway data` action and answers the exit code.
 *
 * @param portsOf - builds the drivers for the cluster (`dataPortsOf` by default; a test passes memory drivers).
 * @throws RunwayInvalidError or RunwayUnresolvedError naming what is missing or refused.
 * @example
 * const code = await runData({ action: "plan", root, environment: "production", cluster: "eu-main", log: console.log });
 */
export async function runData(
  options: DataRunOptions,
  portsOf: (cluster: DataCluster) => DataRunPorts = (cluster) =>
    dataPortsOf(cluster, options.env ?? process.env),
): Promise<number> {
  const { log } = options;
  const declared = readDataDeclaration(options.root, {
    cluster: options.cluster,
    environment: options.environment,
    ...(options.clusters === undefined ? {} : { clusters: options.clusters }),
  });
  const { cluster } = declared;
  const onCluster = declared.databases.filter(
    (database) => database.cluster[options.environment] === cluster.key,
  );

  // Pure actions first: they need no driver and no credential.
  if (options.action === "render") {
    const folder = options.out ?? options.clusters ?? DATA_CLUSTERS_FOLDER;
    const base = isAbsolute(folder) ? folder : join(options.root, folder);
    for (const file of renderDataCluster(cluster, onCluster).files) {
      const path = join(base, file.path);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, file.contents);
      log(`wrote ${path}`);
    }
    return 0;
  }
  if (options.action === "import") {
    if (options.inventory === undefined)
      throw new RunwayInvalidError("runway data import", [
        { path: "--inventory", message: "is required" },
      ]);
    const imported = parsePigstyInventory(readFileSync(options.inventory, "utf8"));
    if (imported.cluster !== null) log(stringify(imported.cluster, { lineWidth: 0 }).trimEnd());
    for (const path of imported.refused)
      log(`refused: ${path} (Runway cannot express it; the take-over waits until none is left)`);
    return imported.cluster === null || imported.refused.length > 0 ? 1 : 0;
  }
  const specs = declaredSpecs(declared);
  if (options.action === "restore-plan") {
    const ports = portsOf(cluster);
    const target = onlySpecs(specs, options.resource, "restore-plan");
    if (
      ports.backups === undefined ||
      options.target === undefined ||
      options.scratchNode === undefined
    )
      throw new RunwayInvalidError("runway data restore-plan", [
        { path: "--target, --scratch-node", message: "are required (and a cluster with backups)" },
      ]);
    for (const step of ports.backups.restorePlan(cluster, {
      database: target.database.database,
      target: options.target,
      scratchNode: options.scratchNode,
    }))
      log(`${step.command} ${step.args.join(" ")}`);
    return 0;
  }

  const ports = portsOf(cluster);
  switch (options.action) {
    case "plan":
    case "drift": {
      const plan = planData(declared, await readDataLive(declared, ports));
      const changed = printPlan(plan, log);
      let inventoryDrift = false;
      if (options.action === "drift" && options.inventory !== undefined) {
        const rendered = renderDataCluster(cluster, onCluster).inventory;
        inventoryDrift = readFileSync(options.inventory, "utf8") !== rendered;
        if (inventoryDrift)
          log(
            `drift: ${options.inventory} differs from the rendered inventory; run runway data render`,
          );
      }
      if (plan.refused) return 1;
      return options.action === "drift" && (changed || inventoryDrift) ? 1 : 0;
    }
    case "apply": {
      const live = await readDataLive(declared, ports);
      const report = await applyData(declared, live, ports, {
        ...(options.kinds === undefined ? {} : { rotate: options.kinds }),
        log,
      });
      if (!report.applied) {
        printPlan(report.plan, log);
        return 1;
      }
      const changed = report.outcomes.filter((outcome) => outcome.status !== "unchanged").length;
      log(
        `applied: ${changed} change(s), ${report.rotations.length} credential write(s), ${report.hyperdrive.length} Hyperdrive configuration(s)`,
      );
      for (const name of report.pendingRestart)
        log(`restart pending: ${name} (scheduled in the maintenance window)`);
      return 0;
    }
    case "status": {
      if (ports.cluster !== undefined) {
        const state = await ports.cluster.inspect(cluster);
        log(
          `cluster ${cluster.key}: leader ${state.leader ?? "(none)"}${state.failsafe === undefined ? "" : `, failsafe ${state.failsafe}`}`,
        );
        for (const node of state.nodes)
          log(
            `  ${node.name}: ${node.role}, ${node.state}${node.lagBytes === undefined ? "" : `, lag ${node.lagBytes} bytes`}${node.pendingRestart ? ", restart pending" : ""}`,
          );
      }
      if (ports.backups !== undefined) {
        const backups = await ports.backups.status(cluster);
        log(
          `backups: last full ${backups.lastFull ?? "(none)"}, last diff ${backups.lastDiff ?? "(none)"}, archive ${backups.archiveOk ? "ok" : "FAILING"}, oldest restore point ${backups.oldestRestorePoint ?? "(none)"}, last drill ${backups.lastDrill ?? "(none)"}`,
        );
      }
      for (const entry of specs) {
        const state = await ports.provisioner.describe(entry.database);
        log(
          `database ${entry.database.database}: ${state.exists ? `${state.connections ?? "?"} connection(s), ${state.roles.length} role(s)` : "missing"}`,
        );
      }
      return 0;
    }
    case "rotate": {
      if (options.retire === true) {
        for (const done of await retireData(declared, ports)) log(`${done.status} ${done.target}`);
        return 0;
      }
      const rotations = await rotateData(declared, ports, {
        ...(options.kinds === undefined ? {} : { kinds: options.kinds }),
        ...(options.resource === undefined ? {} : { resource: options.resource }),
      });
      for (const { rotation } of rotations)
        log(
          `rotated ${rotation.role} to ${rotation.active} -> ${rotation.vaultPath} (${rotation.names.join(", ")}); retire ${rotation.replaced ?? "nothing"} after ${rotation.retireAfter}`,
        );
      return 0;
    }
    case "archive":
    case "drop": {
      const target = onlySpecs(specs, options.resource, options.action);
      // With a backups driver, the final backup's time is the repository's, not the typed one.
      let finalBackupAt = options.finalBackupAt;
      if (options.action === "drop" && ports.backups !== undefined) {
        const backups = await ports.backups.status(cluster);
        // The later of the last full and differential backups (a restore point is not a backup: WAL moves on).
        const ends = [backups.lastFull, backups.lastDiff].filter(
          (end): end is string => end !== undefined && !Number.isNaN(Date.parse(end)),
        );
        finalBackupAt = ends.reduce<string | undefined>(
          (latest, end) =>
            latest === undefined || Date.parse(end) > Date.parse(latest) ? end : latest,
          undefined,
        );
        log(
          `final backup check: newest backup in the repository ended ${finalBackupAt ?? "(none)"}`,
        );
      }
      const confirm = {
        name: options.confirm ?? "",
        ...(options.finalBackup === undefined ? {} : { finalBackupId: options.finalBackup }),
        ...(finalBackupAt === undefined ? {} : { finalBackupAt }),
      };
      const database = {
        ...target.database,
        deletionProtection: target.database.deletionProtection,
      };
      const done =
        options.action === "archive"
          ? await ports.provisioner.archiveDatabase(database, confirm)
          : await ports.provisioner.dropDatabase(database, confirm);
      for (const step of done.steps) log(step);
      if (
        options.action === "drop" &&
        target.hyperdrive !== undefined &&
        ports.hyperdrive !== undefined
      ) {
        const found = await ports.hyperdrive.describe(target.hyperdrive.name);
        if (found !== null) {
          await ports.hyperdrive.remove({ id: found.id, name: found.name });
          log(`removed hyperdrive ${found.name}`);
        }
      }
      return 0;
    }
    case "migrate":
    case "seed": {
      const target = onlySpecs(specs, options.resource, options.action);
      if (
        options.action === "seed" &&
        options.environment === "production" &&
        options.productionSafe !== true
      )
        throw new RunwayUnresolvedError(
          "runway data seed: refused in production unless the seed is marked --production-safe",
        );
      const name = dataSecretNames(target.database.resource, DataRoleKind.Migrator).url;
      const url = (options.env ?? process.env)[name];
      if (url === undefined || url === "")
        throw new RunwayUnresolvedError(
          `${name} is not set in this job: it comes from the vault at ${target.vault.project}/${target.vault.environment}:${target.vault.path}/migrator`,
        );
      if (cluster.driver === "neon") {
        if (url.includes("-pooler."))
          throw new RunwayUnresolvedError(
            `${name} points at a Neon pooler endpoint (-pooler.): migrations run on the direct Neon endpoint, never through PgBouncer`,
          );
      } else {
        const port = portOf(url);
        if (port === cluster.endpoints.primary)
          throw new RunwayUnresolvedError(
            `${name} points at the pooled port ${port}: migrations run on the direct service (${cluster.endpoints.default}), never through PgBouncer`,
          );
      }
      const runner = options.runner ?? runProgram;
      log(
        `stackra db ${options.action} --env ${options.environment} (DATABASE_DIRECT_URL from ${name})`,
      );
      // Migration code runs in the child: it gets the migrator URL, and the job's own credentials are blanked.
      const blank = Object.fromEntries(jobSecretNames(cluster).map((secret) => [secret, ""]));
      await runner("stackra", ["db", options.action, "--env", options.environment], {
        cwd: options.root,
        env: { ...blank, DATABASE_DIRECT_URL: url },
      });
      return 0;
    }
    case "switchover": {
      if (ports.cluster === undefined || options.to === undefined)
        throw new RunwayInvalidError("runway data switchover", [
          { path: "--to", message: "is required (and a cluster driver)" },
        ]);
      const record = await ports.cluster.switchover(cluster, {
        cluster: cluster.key,
        name: options.to,
      });
      log(`switchover ${record.from} -> ${record.to} at ${record.at}`);
      return 0;
    }
    case "failover-plan": {
      if (ports.cluster === undefined)
        throw new RunwayUnresolvedError(`cluster ${cluster.key}: no cluster driver`);
      const health = await ports.cluster.health(cluster);
      for (const check of health.checks)
        log(
          `${check.status.padEnd(4)} ${check.name}${check.detail === undefined ? "" : `: ${check.detail}`}`,
        );
      if (cluster.driver === "neon") {
        log("neon manages compute failover automatically");
        return health.status === "up" ? 0 : 1;
      }
      const state = await ports.cluster.inspect(cluster);
      const candidates = state.nodes.filter(
        (node) =>
          node.role === "replica" &&
          (node.lagBytes ?? Number.POSITIVE_INFINITY) <= cluster.failover.rpoBytes,
      );
      log(
        candidates.length === 0
          ? `no replica within the RPO of ${cluster.failover.rpoBytes} bytes: a failover now would lose data`
          : `candidates: ${candidates.map((node) => `${node.name} (lag ${node.lagBytes ?? 0} bytes)`).join(", ")}`,
      );
      return health.status === "up" ? 0 : 1;
    }
    case "drill": {
      if (ports.backups === undefined || options.scratchNode === undefined)
        throw new RunwayInvalidError("runway data drill", [
          { path: "--scratch-node", message: "is required (and a cluster with backups)" },
        ]);
      const report = await ports.backups.drill(cluster, {
        scratchNode: options.scratchNode,
        sampleRows: 100,
        ...(options.target === undefined ? {} : { target: options.target }),
      });
      for (const entry of report.databases)
        log(
          `${entry.passed ? "passed" : "FAILED"} ${entry.database}${entry.detail === undefined ? "" : `: ${entry.detail}`}`,
        );
      return report.passed ? 0 : 1;
    }
  }
}
