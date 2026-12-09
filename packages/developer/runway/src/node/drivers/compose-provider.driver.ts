/**
 * Stackra file contract:
 * Purpose: `ComposeProviderDriver`, the `compose` driver of the `RunwayProvider` port (ADR 0352 decision 3; loop 1
 *          step 10, STA-3273): `stackra deploy --env <env>` and `stackra promote --to <env>` ship an environment whose
 *          services go to `compose` through it, on the Docker host they run on.
 *          - apply, from a checkout of the commit: exports the clean build folder of the `services/` members
 *            (`composeExport`, through the exporter the CLI passes in: gen's), builds the app image
 *            (`composeBuild`), then runs `composeUp` (secrets check, Postgres check, render, smoke, `docker compose up
 *            --wait`) with the commit, which `deploys.jsonl` records; the record's reference is that up's `at` time;
 *          - verify: the environment must run the record's commit, and every replica of the probe owner must answer
 *            `GET /healthz` and `GET /readyz` as gen's probe routes do (`checkComposeProbes` over
 *            `composeProbeOriginsOf`: 200, the healthy `status`, `cache-control: no-store`);
 *          - rollback: `composeUp` with the earlier record's `at` (every member's image of that up, together);
 *          - current: the commit of the last line of the environment's `deploys.jsonl`, or `null`.
 *          The plan prints the same steps as the `stackra runway compose` commands they match (export, build, up);
 *          apply runs them in this process.
 * Boundary: runs `git` and `docker` through the given runner, on this host only; pushes nothing and reaches no cloud.
 *           Never reads or writes a secret value: the operator writes the environment's secrets file first
 *           (`stackra runway compose secrets`), and `up` refuses without it. A target with a region or a dedicated
 *           deployment is refused: Compose runs one environment on one host. So is a target of any kind but
 *           `services` (a `web: compose` destination): apply only builds and runs the `services/` members, so such a
 *           target would ship the services a second time and none of its own. The image's runtime config holds the
 *           environment's published address, so a promotion builds the commit again for the target environment
 *           (frozen lockfile, pinned engine) instead of moving the other environment's image. Runway never imports
 *           gen (ADR 0352: gen is Runway's build step), so the exporter is passed in; apply refuses without one.
 * Runtime: node
 * Governing contract: ADR 0352 (decisions 1, 3 and 7); ADR 0294 R3 and ADR 0305 rule 3 (the `Driver(Port)` base); the
 *                     2026-12-04 loop 1 plan, step 10 and items A16, A17; ADR 0159 (migrations go forward); STA-3273;
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: the call is timed by `providerFetch`).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { Driver } from "@stackra/container";
import { HealthStatus } from "@stackra/contracts";
import type { HealthReport } from "@stackra/contracts";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { DeployKind } from "#core/enums/deploy-kind.enum";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { RunwayProvider } from "#core/ports/runway-provider.port";
import type { DeployRecord } from "#core/types/deploy-record.type";
import type { DeployStep } from "#core/types/deploy-step.type";
import type { DeployTarget } from "#core/types/deploy-target.type";
import { checkComposeProbes } from "#node/functions/check-compose-probes.function";
import { composeBuild } from "#node/functions/compose-build.function";
import { composeExport } from "#node/functions/compose-export.function";
import { composeProbeOriginsOf } from "#node/functions/compose-probe-origins-of.function";
import { composeUp } from "#node/functions/compose-up.function";
import { readComposeContext } from "#node/functions/read-compose-context.function";
import { runProgram } from "#node/functions/run-program.function";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { ComposeExporter } from "#node/types/compose-exporter.type";
import { providerFetch } from "#node/functions/provider-fetch.function";

/**
 * Ships an environment's services to Compose on this Docker host.
 *
 * @example
 * const compose = Object.assign(new ComposeProviderDriver(), { root, exportBuildFolder: experimentalExportBuildFolder });
 * compose.plan(target, sha); // stackra runway compose export, build, up --env production
 */
export class ComposeProviderDriver extends Driver(RunwayProvider) {
  /** The runway destination this provider serves. */
  override readonly destination = "compose";

  /** The absolute repository root; the CLI sets it to the run's working directory. */
  root = "";

  /** The build-folder export (gen's `experimentalExportBuildFolder`); the CLI passes it, apply refuses without it. */
  exportBuildFolder: ComposeExporter | undefined = undefined;

  /** The command runner `git` and `docker` go through, `runProgram`; a test replaces it. */
  run: CommandRunner = runProgram;

  /** Where progress lines go; the CLI passes its output. */
  log: (line: string) => void = () => undefined;

  /** The HTTP client verify asks the probe routes with; a test may replace it. */
  fetcher: typeof fetch = providerFetch("runway.compose_provider");

  /** The clock an up is recorded at; a test replaces it. */
  now: () => Date = () => new Date();

  /** The image build and the up; a test replaces them. */
  steps: { readonly build: typeof composeBuild; readonly up: typeof composeUp } = {
    build: composeBuild,
    up: composeUp,
  };

  /**
   * The `stackra runway compose` steps apply runs, for review; apply also records `sha` with the up, which the
   * bare `up` command does not.
   */
  override plan(target: DeployTarget, _sha: string): readonly DeployStep[] {
    this.refuseShape(target);
    const env = ["--env", target.environment];
    return [
      { command: "git", args: ["rev-parse", "HEAD"] },
      { command: "stackra", args: ["runway", "compose", "export", ...env] },
      { command: "stackra", args: ["runway", "compose", "build", ...env] },
      { command: "stackra", args: ["runway", "compose", "up", ...env] },
    ];
  }

  /**
   * Exports, builds and starts the environment from the checked-out commit, which must be `sha`.
   *
   * @throws RunwayUnresolvedError when the checkout is another commit, no exporter was given, the export refuses, or a
   *         Compose input is missing (the secrets file, the image).
   * @throws RunwayComposeFailedError when the smoke fails or a service never becomes healthy.
   */
  override async apply(target: DeployTarget, sha: string): Promise<DeployRecord> {
    this.refuseShape(target);
    const root = this.rootOf();
    const head = (await this.run("git", ["rev-parse", "HEAD"], { cwd: root })).trim();
    if (head !== sha)
      throw new RunwayUnresolvedError(
        `the Compose image is built from the checked-out tree: check out ${sha} (now ${head}), then run it again`,
      );
    this.export(root, target.environment);
    const context = readComposeContext(root, target.environment);
    await this.steps.build(context, { run: this.run, log: this.log });
    const at = this.now();
    await this.steps.up(readComposeContext(root, target.environment), {
      run: this.run,
      log: this.log,
      sha,
      now: () => at,
    });
    return { target: target.id, sha, reference: at.toISOString() };
  }

  /** Up when the environment runs `record.sha` and every replica of the probe owner serves both probe routes. */
  override async verify(target: DeployTarget, record: DeployRecord): Promise<HealthReport> {
    const current = await this.current(target);
    if (current !== record.sha)
      return {
        status: HealthStatus.Down,
        detail: `${target.environment} runs ${current ?? "nothing"} on this host, not ${record.sha}`,
      };
    const context = readComposeContext(this.rootOf(), target.environment);
    return checkComposeProbes(composeProbeOriginsOf(context), { fetch: this.fetcher });
  }

  /**
   * Runs every member's image of the up `to` recorded (its reference is that up's `at` time) again.
   *
   * @throws RunwayUnresolvedError when `deploys.jsonl` has no up at that time, or its images cannot run the app.
   */
  override async rollback(target: DeployTarget, to: DeployRecord): Promise<DeployRecord> {
    this.refuseShape(target);
    const at = this.now();
    await this.steps.up(readComposeContext(this.rootOf(), target.environment), {
      run: this.run,
      log: this.log,
      rollback: to.reference,
      sha: to.sha,
      now: () => at,
    });
    return { target: target.id, sha: to.sha, reference: at.toISOString() };
  }

  /**
   * The commit the environment's last good up on this host shipped, or `null` when none names one.
   *
   * @throws RunwayUnresolvedError when the last line of `deploys.jsonl` is not JSON (a hand edit or a cut write).
   */
  override current(target: DeployTarget): Promise<string | null> {
    const path = join(
      this.rootOf(),
      COMPOSE_DEPLOY.folder,
      target.environment,
      COMPOSE_DEPLOY.deploysFile,
    );
    if (!existsSync(path)) return Promise.resolve(null);
    const last = readFileSync(path, "utf8")
      .split("\n")
      .findLast((line) => line.trim() !== "");
    if (last === undefined) return Promise.resolve(null);
    let entry: unknown;
    try {
      entry = JSON.parse(last);
    } catch {
      // A bare SyntaxError would reach `stackra promote` with no file named; say which record to fix.
      return Promise.reject(
        new RunwayUnresolvedError(
          `${path}: the last line is not JSON; fix or remove it, or name the commit to promote`,
        ),
      );
    }
    const sha = (entry as { sha?: unknown } | null)?.sha;
    return Promise.resolve(typeof sha === "string" && sha !== "" ? sha : null);
  }

  /** The repository root, which the CLI must have set. */
  private rootOf(): string {
    if (this.root === "")
      throw new RunwayUnresolvedError(
        "the compose provider has no repository root: build it with `root` set (stackra deploy does)",
      );
    return this.root;
  }

  /**
   * Writes the build folder of the `services/` members (`composeExport`).
   *
   * @throws RunwayUnresolvedError when no exporter was given, there is no member, or the export refuses.
   */
  private export(root: string, environment: string): void {
    if (this.exportBuildFolder === undefined)
      throw new RunwayUnresolvedError(
        "the compose provider has no build-folder exporter: run it through `stackra deploy`, which passes gen's",
      );
    const { folder, members } = composeExport(root, environment, this.exportBuildFolder);
    this.log(`exported ${folder} from ${members.join(", ")}`);
  }

  /**
   * Refuses a target Compose cannot run: it ships the `services` kind only, and one environment runs on one host, so
   * it has no regions or dedicated deployments.
   *
   * @throws RunwayUnresolvedError naming the target and the fix.
   */
  private refuseShape(target: DeployTarget): void {
    // Only the services image is built and run here; any other kind would re-ship the services and none of its own.
    if (target.kind !== DeployKind.Services)
      throw new RunwayUnresolvedError(
        `${target.id}: compose ships only services; set environments.${target.environment}.destinations.${target.kind} to a destination that ships ${target.kind}`,
      );
    if (target.dedicated !== undefined)
      throw new RunwayUnresolvedError(
        `${target.id}: compose runs one environment on one Docker host and has no dedicated deployments; ship environments.${target.environment}.dedicated.${target.dedicated.key} to another destination`,
      );
    if (target.region !== undefined)
      throw new RunwayUnresolvedError(
        `${target.id}: compose runs one environment on one Docker host, so it takes no region; remove environments.${target.environment}.regions or ship its services to a cloud destination`,
      );
  }
}
