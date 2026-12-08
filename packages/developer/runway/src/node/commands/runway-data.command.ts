/**
 * Stackra file contract:
 * Purpose: `RunwayDataCommand`, `runway data <action>` (ADR 0544 decision 8): Figentra Data's lifecycle from the
 *          cluster
 *          file and the root runway's `figentra-data` resources: plan, apply, drift, status, render, import, rotate,
 *          archive, drop, migrate, seed, switchover, failover-plan, drill and restore-plan. The work is `runData`'s.
 * Boundary: a thin shell over `runData`; it prints names, settings and vault paths only. Credentials come from the
 *           job's
 *           environment by the names the cluster file and the vault give, never from a flag.
 * Runtime: node
 * Governing contract: ADR 0544 (decision 8; proposed, STA-3616).
 */
import { Enum } from "@stackra/contracts";
import { Argument, Command, Option, type CommandIo } from "@stackra/console";

import { DataRoleKind } from "#core/enums/data-role-kind.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { runData } from "#node/functions/run-data.function";
import { DATA_ACTIONS } from "#node/constants/data-actions.constant";
import type { DataAction } from "#node/types/data-action.type";

/** An option left at its empty default reads as absent. */
function text(value: string): string | undefined {
  return value === "" ? undefined : value;
}

/** Runs one Figentra Data action. */
export class RunwayDataCommand extends Command({
  name: "data",
  bin: true,
  description:
    "Figentra Data: plan, apply, drift, status, render, import, rotate, archive, drop, migrate, seed, switchover, failover-plan, drill or restore-plan a cluster's databases",
  examples: [
    "runway data plan --cluster eu-main --env production",
    "runway data apply --cluster eu-main --env staging",
    "runway data rotate --cluster eu-main --env production --kinds app,hd",
    "runway data render --cluster eu-main --env production --out infra/data",
  ],
}) {
  /** The action the command runs, one of the data actions. */
  @Argument({ description: `The action (${DATA_ACTIONS.join(", ")})` })
  action!: string;

  /** The cluster key. */
  @Option({ description: "The cluster key (its file is <clusters>/<key>.yaml)" })
  cluster = "";

  /** The environment the command runs for, such as staging or production. */
  @Option({ description: "The environment (staging, production, …)" })
  env = "";

  /** The folder of cluster files. */
  @Option({
    description: "The folder of cluster files, relative to the repository root (default data)",
  })
  clusters = "";

  /** The one figentra-data resource a per-database action acts on. */
  @Option({
    description: "One figentra-data resource (rotate, archive, drop, migrate, seed, restore-plan)",
  })
  resource = "";

  /** The login kinds to rotate. */
  @Option({
    description: "Login kinds to rotate, comma separated (migrator, app, hd, ro, analytics)",
  })
  kinds = "";

  /** Retire replaced alternates instead of rotating. */
  @Option({
    description: "rotate: disable alternates whose grace period is over, instead of rotating",
  })
  retire = false;

  /** The live name, repeated. */
  @Option({ description: "archive, drop: the live database name, repeated" })
  confirm = "";

  /** The final backup's id. */
  @Option({ description: "drop: the id of a backup taken within the hour" })
  finalBackup = "";

  /** When the final backup finished. */
  @Option({ description: "drop: when that backup finished (ISO time)" })
  finalBackupAt = "";

  /** The switchover target. */
  @Option({ description: "switchover: the node to promote" })
  to = "";

  /** A deployed inventory. */
  @Option({ description: "import, drift: a deployed Pigsty inventory file" })
  inventory = "";

  /** The render folder. */
  @Option({ description: "render: the folder to write the inventory and OpenTofu inputs to" })
  out = "";

  /** A point in time. */
  @Option({ description: "restore-plan, drill: the point in time (ISO)" })
  target = "";

  /** The scratch node. */
  @Option({ description: "restore-plan, drill: the scratch node restored onto" })
  scratchNode = "";

  /** Allows a production seed. */
  @Option({ description: "seed: the seed is safe for production" })
  productionSafe = false;

  /** The runner; a test replaces it. */
  run: typeof runData = runData;

  /**
   * Runs the action and resolves with its exit code.
   *
   * @throws RunwayInvalidError for an unknown action or kind, or a missing --cluster or --env.
   */
  async handle(io: CommandIo): Promise<number> {
    if (!(DATA_ACTIONS as readonly string[]).includes(this.action))
      throw new RunwayInvalidError("runway data", [
        { path: "action", message: `expected one of ${DATA_ACTIONS.join(", ")}` },
      ]);
    if (this.cluster === "" || this.env === "")
      throw new RunwayInvalidError("runway data", [
        { path: "--cluster, --env", message: "are required" },
      ]);
    const kinds = this.kinds === "" ? undefined : this.kinds.split(",").map((kind) => kind.trim());
    const known = Enum.values(DataRoleKind) as string[];
    for (const kind of kinds ?? [])
      if (!known.includes(kind) || kind === DataRoleKind.Owner)
        throw new RunwayInvalidError("runway data", [
          { path: "--kinds", message: `${kind} is not a login kind` },
        ]);
    const optional = {
      clusters: text(this.clusters),
      resource: text(this.resource),
      confirm: text(this.confirm),
      finalBackup: text(this.finalBackup),
      finalBackupAt: text(this.finalBackupAt),
      to: text(this.to),
      inventory: text(this.inventory),
      out: text(this.out),
      target: text(this.target),
      scratchNode: text(this.scratchNode),
    };
    return this.run({
      action: this.action as DataAction,
      root: repositoryRoot(io.cwd),
      environment: this.env,
      cluster: this.cluster,
      ...Object.fromEntries(Object.entries(optional).filter(([, value]) => value !== undefined)),
      ...(kinds === undefined ? {} : { kinds: kinds as DataRoleKind[] }),
      retire: this.retire,
      productionSafe: this.productionSafe,
      log: (line) => io.output.line(line),
    });
  }
}
