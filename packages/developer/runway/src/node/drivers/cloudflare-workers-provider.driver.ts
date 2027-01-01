/**
 * Stackra file contract:
 * Purpose: `CloudflareWorkersProviderDriver`, the `cloudflare-workers` driver of the `RunwayProvider` port: from a
 *          checkout of the release commit it builds each Worker member of `targets.cloudflare-workers.members` that
 *          ships under the target's kind, swaps the placeholder binding ids in its `wrangler.jsonc` for the real ones
 *          (restored afterwards), applies its D1 migrations, renders the operational settings of runway.yaml into it (ADR 0519), uploads a version (`wrangler versions upload --message <sha>`) with its
 *          secrets in a private temporary file, adds it to the deployment at 0% (`wrangler versions deploy <old>@100
 *          <new>@0`; Cloudflare honours a version override only for a version in the current deployment), smoke-tests it
 *          there by version override, then moves traffic to it in the member's `rollout`
 *          steps (production only), smoke-testing after each hold and putting the previous version back at 100% on a
 *          failure; a member with Durable Object migrations goes out through `wrangler deploy` at 100% instead. Every
 *          smoke proves the version that answered is the one under test (`x-stackra-version` on every answer, or the
 *          `/-/version` route of a static Worker; STA-2786), so a smoke that reaches the old version fails. Current reads the commit back from `wrangler deployments list`, verify adds each
 *          member's smoke checks against the recorded version (retried while a new version or a new domain's certificate comes up), and rollback returns every member to the version recorded for a commit.
 *          A partial step and the rollback after a failed step carry a message that is no bare SHA, so `current` keeps
 *          naming the commit that serves. A version uploaded before the proof names none: verify then takes
 *          Cloudflare's own deployment (that version at 100%) as the proof. After the 0% smoke, each promotion step's
 *          smoke has `stepSmokeAttempts` and stops at `deadline` (`RUNWAY_DEPLOY_DEADLINE`), so a degraded step rolls
 *          back before the job's timeout can kill it mid-split. Every phase prints one line to `log` (build, migrations,
 *          upload, the version id, each smoke attempt, each rollout step with its percentage and hold, any rollback), and
 *          each command's output streams there line by line while it runs, every secret value masked (STA-2860).
 *          Before anything ships (STA-3722), each member's Worker is looked up (`wrangler deployments status`, code
 *          10007 when it does not exist) and each Custom Domain is resolved in public DNS: a Worker that does not exist
 *          yet goes out through `wrangler deploy` at 100% (which creates it and attaches its Custom Domains, as
 *          `wrangler versions upload` cannot) and is then smoked, while later deploys keep the staged 0% flow. A
 *          Custom Domain that is a CNAME to another host is refused (wrangler would replace that record without asking,
 *          and that record is not Runway's), naming the record the owner removes. A Custom Domain with no record on a
 *          Worker that exists (a version upload attaches no Custom Domain) is attached through the Workers
 *          custom-domain API (`PUT /accounts/<id>/workers/domains`), which creates its proxied DNS record itself
 *          (STA-3856, owner ruling 2026-12-09 "yes runway owns dns"); the line naming it is printed first, and nothing
 *          is attached when any member is refused. Without `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` it is
 *          refused as before, naming the domain the owner attaches. Every smoke URL must be on one of the member's
 *          Custom Domains, when it declares any.
 *          A member with a `service` block is a generated Stackra service (ADR 0542): its dependencies are built, gen
 *          exports its Workers build (`exportWorker`, injected by the CLI, else the facts an earlier
 *          `stackra runway workers:export` wrote), its Postgres migrations run over the direct database URL before the
 *          upload, its whole wrangler config is rendered from gen's facts, its `service` settings and runway.yaml's
 *          layers into `.stackra/worker/wrangler.deploy.json` (removed after the upload), its secrets are gen's
 *          `@Secret` names (less those moved to the Secrets Store), its wrangler commands name the Worker
 *          (`--name`, `{member}-{environment}` by default) since it keeps no `wrangler.jsonc`, its smoke defaults to
 *          the service probes (`/healthz`, `/readyz`) on its Custom Domains, and its Cron Triggers and queue consumers
 *          follow the version to 100% (`wrangler triggers deploy`). For every member with Durable Object migrations,
 *          the live migration tag (and, for a service, the live classes) is read first with a read-only API call, so a
 *          deploy whose classes are all live keeps the staged rollout and only a new class deploys at 100% (a
 *          hand-written member whose live tag cannot be read keeps its old 100% path). The service's queue names carry
 *          the environment (`queueNamePrefixOf`), so staging and production never share a queue or its consumer.
 *          Before it plans or applies, it refuses a runway that breaks the gateway rule (`checkWorkersGateway`,
 *          STA-3827: a private service with a public hostname, `public: true` with no reason); a private member is
 *          rendered with `workers.dev` and Preview URLs off. Rollback, current and verify skip that check.
 * Boundary: runs `pnpm` (turbo and each member's own wrangler) through the given `CommandRunner`; wrangler logs in
 *           with the job's `CLOUDFLARE_API_TOKEN` (decrypted from sops in CI) or the owner's session. Ids, vars and
 *           secrets are read by name from `env`; a secret value goes to wrangler only in a 0600 file in a fresh temporary
 *           folder, removed right after the upload (wrangler can't open /dev/stdin when it is a socket, as on Linux
 *           runners), never as an argument or a log line. When `runways` is set, the member's declared secrets are read
 *           from `env`, where the secrets-decrypt action put its sops scope (`readMemberSecrets`, in a proved CI job),
 *           before anything ships (ADR 0525); a generated service's `@Secret` that neither its runway declares nor
 *           the job's environment holds is refused there too, never dropped from the secrets file. Agents and tests
 *           never apply against a real account (ADR 0352 decision 6).
 * Runtime: node
 * Governing contract: ADR 0352 (decisions 1, 3 and 6); ADR 0284 (Workers members); ADR 0173 (no secret is an
 *                     argument); ADR 0294 R3 and ADR 0305 rule 3 (the `Driver(Port)` base); STA-1921; ADR 0519; STA-1989, STA-1990;
 *                     ADR 0536 (gate 2, the version proof); STA-2786; STA-2860 (the streamed, masked deploy log);
 *                     ADR 0542 (decisions 2, 3 and 4: generated service members, migrations before the upload);
 *                     STA-3722 (the first deploy, and the Custom Domain preflight); ADR 0542 (amendment of
 *                     2026-12-09: services private behind the product's API gateway, STA-3827); STA-3856 (Runway
 *                     attaches a missing Custom Domain of a Worker that exists).
 */
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative } from "node:path";

import { Driver } from "@stackra/container";
import { HealthStatus } from "@stackra/contracts";
import type { HealthReport } from "@stackra/contracts";
import type { z } from "zod";

import { CLOUDFLARE_WORKERS_SETTINGS_SCHEMA } from "#core/constants/cloudflare-workers-settings-schema.constant";
import { DIRECT_DATABASE_URL_VARIABLE } from "#core/constants/direct-database-url-variable.constant";
import { WORKER_BUILD_FACTS_SCHEMA } from "#core/constants/worker-build-facts-schema.constant";
import { WORKER_GATEWAY } from "#core/constants/worker-gateway.constant";
import { WORKER_SERVICE_FILES } from "#core/constants/worker-service-files.constant";
import { WORKER_SERVICE_PROBES } from "#core/constants/worker-service-probes.constant";
import { WORKER_VERSION } from "#core/constants/worker-version.constant";
import { DeployKind } from "#core/enums/deploy-kind.enum";
import { WorkerVersionProof } from "#core/enums/worker-version-proof.enum";
import { RunwayDeployFailedError } from "#core/errors/runway-deploy-failed.error";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { checkWorkersGateway } from "#core/functions/check-workers-gateway.function";
import { diffWorkerSettings } from "#core/functions/diff-worker-settings.function";
import { durableObjectMigrationsOf } from "#core/functions/durable-object-migrations-of.function";
import { gatewayPlanOf } from "#core/functions/gateway-plan-of.function";
import { gatewayRoutesOf } from "#core/functions/gateway-routes-of.function";
import { gatewayWorkerNameOf } from "#core/functions/gateway-worker-name-of.function";
import { isPrivateWorkerMember } from "#core/functions/is-private-worker-member.function";
import { maskSecrets } from "#core/functions/mask-secrets.function";
import { renderGatewayConfig } from "#core/functions/render-gateway-config.function";
import { renderWorkerBindings } from "#core/functions/render-worker-bindings.function";
import { renderWorkerServiceConfig } from "#core/functions/render-worker-service-config.function";
import { renderWranglerConfig } from "#core/functions/render-wrangler-config.function";
import { servedVersionProblem } from "#core/functions/served-version-problem.function";
import { workerNameOf } from "#core/functions/worker-name-of.function";
import { workerServiceSteps } from "#core/functions/worker-service-steps.function";
import { workerSettingsOf } from "#core/functions/worker-settings-of.function";
import { RunwayProvider } from "#core/ports/runway-provider.port";
import type { DeployRecord } from "#core/types/deploy-record.type";
import type { DeployStep } from "#core/types/deploy-step.type";
import type { CloudflareWorkersSettings } from "#core/types/cloudflare-workers-settings.type";
import type { DeployTarget } from "#core/types/deploy-target.type";
import type { GatewayExporter } from "#core/types/gateway-exporter.type";
import type { LiveDurableObjects } from "#core/types/live-durable-objects.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";
import type { WorkerDrift } from "#core/types/worker-drift.type";
import type { WorkerExporter } from "#core/types/worker-exporter.type";
import type { WorkerSettings } from "#core/types/worker-settings.type";
import { readMemberSecrets } from "#node/functions/read-member-secrets.function";
import { resolveHostRecords } from "#node/functions/resolve-host-records.function";
import { runProgram } from "#node/functions/run-program.function";
import { withTransientRetry } from "#node/functions/with-transient-retry.function";
import { workerVarsOf } from "#node/functions/worker-vars-of.function";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { DeployRunways } from "#node/types/deploy-runways.type";
import type { HostRecords } from "#node/types/host-records.type";
import type { SmokeAnswer } from "#node/types/smoke-answer.type";
import type { WorkerVars } from "#node/types/worker-vars.type";

/**
 * One parsed member of `targets.cloudflare-workers.members`, or the product's API gateway (`gateway: true`, STA-3827),
 * which `membersOf` adds as a member of the services kind so it ships, smokes and rolls back like one.
 */
type Member = z.output<typeof CLOUDFLARE_WORKERS_SETTINGS_SCHEMA>["members"][string] & {
  readonly gateway?: true;
};

/** One smoke check of a member: its own, or a generated service's probe on a Custom Domain. */
type Smoke = Member["smoke"][number];

/**
 * Where a member's wrangler commands run and how they name the Worker: a hand-written member runs in its folder,
 * where its `wrangler.jsonc` names it; a generated service keeps no `wrangler.jsonc`, so every command names the Worker
 * (`select`, `--name <worker>`) and the upload reads the rendered deploy config (`config`).
 */
type Place = {
  /** The member folder, where its package.json (and wrangler dev dependency) is. */
  readonly cwd: string;
  /** The arguments that name the Worker for commands that read no config. */
  readonly select: readonly string[];
  /** The rendered deploy config, relative to `cwd`, for the commands that read one; unset for a hand-written member. */
  readonly config?: string;
};

/** The member's own wrangler, from its `catalog:deploy` dev dependency. */
const WRANGLER = ["exec", "wrangler"] as const;

/** A full commit SHA: the message of every deployment this provider makes. */
const SHA = /^[0-9a-f]{40}$/;

/** A binding id wrangler accepts (a D1 uuid, a 32-hex KV namespace); nothing that could break out of a JSON string. */
const ID = /^[A-Za-z0-9-]+$/;

/** The version line `wrangler versions upload` ("Worker Version ID") and `wrangler deploy` ("Current Version ID") print. */
const VERSION = /(?:Worker|Current) Version ID:\s*([0-9a-f-]{36})/;

/** How long a gradual rollout holds each partial step. */
const ROLLOUT_HOLD_MS = 5 * 60_000;

/** The variables whose values are masked in every line printed, besides each member's secrets and smoke bearers. */
const ALWAYS_MASKED = ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_API_TOKEN_READ"] as const;

/** What a promotion needs on top of its holds before the deadline: its smokes and, on a failure, the rollback. */
const PROMOTION_MARGIN_MS = 3 * 60_000;

/** Cloudflare's error code for a Worker that does not exist (was never deployed). */
const NOT_FOUND = /\[code: 10007\]/;

/**
 * The message of the deployment that adds a version at 0% for its smoke, and of the one that takes it out again after
 * a failed smoke. Neither is a bare SHA, so `current` keeps reading the commit that serves.
 */
const STAGED = (sha: string): string => `${sha} (0% smoke)`;
const UNSTAGED = (sha: string): string => `${sha} (0% smoke failed)`;

/**
 * The message of a partial promotion step, and of the rollback after a failed step. Neither is a bare SHA: while a
 * step holds, `current` names the commit that served before; after the rollback, `current` skips the failed attempt.
 */
const STEPPED = (sha: string, percent: number): string => `${sha} (${percent}%)`;
const ROLLED_BACK = (sha: string, before: string): string => `${sha} (rolled back to ${before})`;

/** A rollback message: the commit whose attempt it ended. */
const ROLLED_BACK_FROM = /^([0-9a-f]{40}) \(rolled back to /;

/** The version proof a probe applies; `legacy` (verify only) accepts an answer that names no version. */
type Proof = {
  /** The version that must answer. */
  readonly version: string;
  /** Whether this is the `/-/version` route of a static Worker. */
  readonly route: boolean;
  /**
   * Set by verify: an answer that names no version (2xx without the header, or a route answering 404) is a version
   * uploaded before the proof existed; its URL is added here and verify asks Cloudflare's deployment instead.
   */
  readonly legacy?: Set<string>;
};

/** How a smoke run is made: by override, with how many attempts per check, until when. */
type SmokeRun = {
  /** The override header value routing every request to the version. */
  readonly override?: string;
  /** Attempts per check; `smokeAttempts` when unset. */
  readonly attempts?: number;
  /** Epoch ms after which a check is not retried. */
  readonly until?: number;
  /** See `Proof.legacy`. */
  readonly legacy?: Set<string>;
};

/** A string, or a `//` or `/* *\/` comment; the strings are kept. */
const JSONC_TOKEN = /("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;

/**
 * Whether a rendered wrangler config ships Durable Object migrations. "Versions of Worker bundles that change Durable
 * Object class lifecycle cannot be uploaded"; apply them with `wrangler deploy`
 * (developers.cloudflare.com/workers/versions-and-deployments/gradual-deployments/with-durable-objects/). So such a
 * member goes out at 100% that way (ADR 0519 decision 3).
 */
function migrates(config: { migrations?: unknown }, live?: LiveDurableObjects | null): boolean {
  if (config.migrations === undefined) return false;
  // Unread (no read token) or never deployed: any `migrations` array takes the 100% path, the safe side.
  if (live === undefined || live === null) return true;
  const tags = Array.isArray(config.migrations)
    ? (config.migrations as { tag?: unknown }[]).map((migration) => migration.tag)
    : [];
  // Every migration applied (the live tag is the last one): the version uploads and rolls out in steps.
  return tags.length === 0 || live.tag !== tags.at(-1);
}

/** Whether `value` is a plain object. */
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A Cloudflare account id. */
const ACCOUNT = /^[0-9a-f]{32}$/;

/** The page size of the Durable Object namespaces listing (Cloudflare's maximum). */
const NAMESPACES_PAGE = 1000;

/** Where the settings live in runway.yaml. */
const SETTINGS_PATH = "targets.cloudflare-workers";

/**
 * Deploys the Worker members of a runway target with wrangler.
 *
 * @example
 * const workers = new CloudflareWorkersProviderDriver();
 * workers.only = ["registry"];
 * await workers.apply(target, sha); // { target, sha, reference: "registry=<version id>" }
 */
export class CloudflareWorkersProviderDriver extends Driver(RunwayProvider) {
  /** The runway destination this provider serves. */
  override readonly destination = "cloudflare-workers";

  /** The command runner, `runProgram`; a test or a dry run replaces it. */
  run: CommandRunner = runProgram;

  /** The environment ids, vars and secrets are read from; a test replaces it. */
  env: Readonly<Record<string, string | undefined>> = process.env;

  /** The root and member runways; when set, the declared secrets are read in a proved CI job (STA-606). */
  runways?: DeployRunways;

  /** A test's answer to "is this a proved CI job"; unset, the job's GitHub OIDC token proves it (STA-2100). */
  ci?: boolean;

  /** The smoke request; a test replaces it. */
  fetch: (url: string, headers?: Record<string, string>) => Promise<SmokeAnswer> = (url, headers) =>
    globalThis.fetch(url, {
      ...(headers ? { headers } : {}),
      redirect: "manual",
      signal: AbortSignal.timeout(30_000),
    });

  /**
   * The public DNS answer for one Custom Domain, read before anything ships (STA-3722); a test replaces it. Reads only:
   * a missing record is made by attaching the domain (`attachDomain`), never written directly.
   */
  resolveHost: (host: string) => Promise<HostRecords> = (host) => resolveHostRecords(host);

  /**
   * Attaches `hostname` as a Custom Domain of Worker `service` in `account` through the Workers custom-domain API
   * (`PUT /accounts/<account>/workers/domains`, STA-3856); Cloudflare creates the domain's proxied DNS record and its
   * certificate itself. Attaching a domain already attached to the same Worker changes nothing. A test replaces it;
   * the token goes only into the request header.
   */
  attachDomain: (
    account: string,
    hostname: string,
    service: string,
    token: string,
  ) => Promise<void> = async (account, hostname, service, token) => {
    const response = await globalThis.fetch(
      `https://api.cloudflare.com/client/v4/accounts/${account}/workers/domains`,
      {
        method: "PUT",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ hostname, service }),
        signal: AbortSignal.timeout(30_000),
      },
    );
    if (!response.ok)
      throw new RunwayUnresolvedError(
        `Cloudflare answered ${response.status} to attaching ${hostname} as a Custom Domain of ${service}`,
      );
  };

  /** Smoke attempts per check, `smokeIntervalMs` apart: ten minutes covers a new domain's certificate. */
  smokeAttempts = 60;

  /**
   * Attempts a check may see another version answer before it fails: a deployment reaches the edge within seconds, so
   * a minute of the old version is a smoke that will not reach the new one.
   */
  proofAttempts = 6;

  /**
   * Attempts per check of a promotion step's smoke. The 0% smoke already waited out a new domain's certificate, so a
   * step that still fails is degraded: it fails in about a minute and rolls back, inside the job's timeout.
   */
  stepSmokeAttempts = 6;

  /** The wait between smoke attempts; a test sets 0. */
  smokeIntervalMs = 10_000;

  /**
   * The wait before each retry of a wrangler command that failed with a transient platform failure
   * (`TRANSIENT_PLATFORM_ERRORS`, such as "listing containers failed"); its length is the retry limit. Any other
   * failure is never retried (STA-3696). A test sets zeros.
   */
  retryDelaysMs: readonly number[] = [5000, 15_000];

  /** The clock, in epoch ms; a test replaces it. */
  now: () => number = Date.now;

  /**
   * Where the phase lines and each command's streamed output go, one line per call, every secret already masked
   * (STA-2860); standard error by default, so a deploy job's log shows progress while it runs. A test replaces it.
   */
  log: (line: string) => void = (line) => {
    process.stderr.write(`${line}\n`);
  };

  /** Holds a partial rollout step, in milliseconds; a test replaces it. */
  sleep: (ms: number) => Promise<void> = (ms) =>
    new Promise((resolve) => {
      setTimeout(resolve, ms);
    });

  /** A read-only Cloudflare API GET, the `result` of the answer; a test replaces it. */
  read: (path: string, token: string) => Promise<Record<string, unknown>> = async (path, token) => {
    const response = await globalThis.fetch(`https://api.cloudflare.com/client/v4${path}`, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok)
      throw new RunwayUnresolvedError(`Cloudflare answered ${response.status} to GET ${path}`);
    return ((await response.json()) as { result: Record<string, unknown> }).result;
  };

  /** The repository root the member paths are relative to. */
  root = ".";

  /** The member keys to ship; empty ships every member of the target's kind. */
  only: readonly string[] = [];

  /**
   * gen's Workers exporter for a generated service member (ADR 0542), injected by the CLI because Runway never imports
   * gen. Unset, `apply` reads the facts an earlier `stackra runway workers:export` step wrote under the member.
   */
  exportWorker?: WorkerExporter;

  /**
   * gen's gateway writer (STA-3827), injected by the CLI because Runway never imports gen; without it, the module a
   * earlier run wrote at `WORKER_GATEWAY.files.entry` ships, and none is refused before anything is uploaded.
   */
  exportGateway?: GatewayExporter;

  /** The secret values of the deploy under way (each member's secrets and smoke bearers), masked in every line. */
  private readonly secretValues = new Set<string>();

  /** The facts of each generated service member read or exported in this run, by member key. */
  private readonly facts = new Map<string, WorkerBuildFacts>();

  /**
   * Epoch ms by which a promotion must have ended, from `RUNWAY_DEPLOY_DEADLINE` (epoch seconds, set by the deploy job
   * below its timeout). A promotion whose holds do not fit starts no step; a step's smoke stops retrying at it and
   * the previous version goes back. Unset, no deadline.
   */
  get deadline(): number | undefined {
    const seconds = Number(this.env["RUNWAY_DEPLOY_DEADLINE"] ?? "");
    return Number.isInteger(seconds) && seconds > 0 ? seconds * 1000 : undefined;
  }

  /**
   * Per member: build, migrate, upload a version (with its secrets), deploy it (the id swap and its restore are file
   * edits, not commands). A Worker that does not exist yet is found only at apply, which deploys it with `wrangler
   * deploy` instead (STA-3722). A generated service member builds its dependencies, exports its Workers build,
   * applies its Postgres migrations, uploads with its rendered config and moves its triggers with the version.
   */
  override plan(target: DeployTarget, sha: string): readonly DeployStep[] {
    this.checkGateway(target);
    return this.membersOf(target).flatMap(([key, member]) => {
      if (member.gateway === true) return this.planGateway(target, key, member, sha);
      if (member.service !== undefined) return this.planService(target, key, member, sha);
      const cwd = join(this.root, member.path);
      const config = join(cwd, "wrangler.jsonc");
      // Without the file (a plan away from the checkout) the member plans the versioned path.
      const migrating =
        existsSync(config) &&
        migrates(
          JSON.parse(this.render(target, key, readFileSync(config, "utf8"))) as {
            migrations?: unknown;
          },
        );
      return [
        { command: "pnpm", args: this.buildArgs(member), cwd: this.root },
        ...member.d1.map((database) => ({
          command: "pnpm",
          args: [...WRANGLER, "d1", "migrations", "apply", database, "--remote"],
          cwd,
        })),
        {
          command: "pnpm",
          args: this.uploadArgs(sha, this.planVars(target, key, member), {
            migrating,
            secrets: Object.keys(member.secrets).length > 0,
          }),
          cwd,
        },
        // The version joins the deployment at 0% for its smoke, then takes the traffic (in steps in production).
        ...(migrating
          ? []
          : [
              {
                command: "pnpm",
                args: this.deployVersionArgs(
                  [
                    ["$SERVING", 100],
                    ["$VERSION", 0],
                  ],
                  STAGED(sha),
                ),
                cwd,
              },
              { command: "pnpm", args: this.deployVersionArgs([["$VERSION", 100]], sha), cwd },
            ]),
      ];
    });
  }

  /**
   * Runs the plan from the checked-out commit, which must be `sha`; every id and secret must be set first. Every
   * generated service member is exported and checked before anything ships, so a missing value fails with nothing
   * changed.
   */
  override async apply(target: DeployTarget, sha: string): Promise<DeployRecord> {
    const head = (await this.run("git", ["rev-parse", "HEAD"], {})).trim();
    if (head !== sha)
      throw new RunwayUnresolvedError(
        `Workers are built from the checked-out tree: check out ${sha} (now ${head})`,
      );
    this.checkGateway(target);
    const members = this.membersOf(target);
    // gen's facts of every generated service first: its ids, secrets and smoke are checked against them.
    this.facts.clear();
    for (const [key, member] of members)
      if (member.service !== undefined) {
        this.say(key, "export the Workers build (gen)");
        this.facts.set(key, await this.exportFacts(target, key, member));
      }
    // The gateway's route table is every routed service's routes: a service this run does not ship still needs its
    // facts (STA-3827).
    const settings = CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.parse(target.settings);
    if (members.some(([, member]) => member.gateway === true))
      for (const { member: key } of gatewayRoutesOf(settings)) {
        const member = settings.members[key];
        if (this.facts.has(key) || member === undefined) continue;
        this.say(key, "export the Workers build (gen) for the gateway's route table");
        this.facts.set(key, await this.exportFacts(target, key, member));
      }
    for (const [key, member] of members) this.checkValues(target, key, member);
    // A required config name the code reads and this deploy passes nowhere is named before anything ships (STA-3696).
    for (const [key, member] of members)
      for (const warning of this.varsOf(target, key, member).warnings)
        this.say(key, `warning: ${warning}`);
    // Read every Worker's values before anything ships: a missing secret fails with nothing changed.
    const secrets = new Map<string, ReadonlyMap<string, string>>();
    for (const [key, member] of members) {
      if (this.runways === undefined || Object.keys(this.secretsOf(key, member)).length === 0)
        continue;
      const read = await readMemberSecrets({
        environment: target.environment,
        member: basename(member.path),
        runways: this.runways,
        ci: this.ci,
        env: this.env,
      });
      secrets.set(key, read);
    }
    // A generated service reads every `@Secret` gen found: one its member runway does not declare would be dropped from
    // the secrets file (JSON leaves an unset value out) and the Worker would boot without it. Refused before anything
    // ships, naming the secrets, never a value.
    const unset: { path: string; message: string }[] = [];
    for (const [key, member] of members) {
      if (member.service === undefined || this.runways === undefined) continue;
      const missing = Object.entries(this.secretsOf(key, member))
        .filter(([name, from]) => (secrets.get(key)?.get(name) ?? this.env[from] ?? "") === "")
        .map(([name]) => name);
      if (missing.length > 0)
        unset.push({
          path: `${SETTINGS_PATH}.members.${key}.service`,
          message: `the service reads ${missing.join(", ")}, which neither its runway's secrets nor the deploy job's environment hold: declare them in ${member.path}/runway.yaml`,
        });
    }
    if (unset.length > 0) throw new RunwayInvalidError("deploy environment", unset);
    // Every value that could reach a line printed below is masked there.
    this.secretValues.clear();
    for (const [key, member] of members) {
      for (const [name, from] of Object.entries(this.secretsOf(key, member)))
        this.secretValues.add(secrets.get(key)?.get(name) ?? this.env[from] ?? "");
      for (const smoke of this.smokesOf(target, key, member))
        if (smoke.bearer !== undefined) this.secretValues.add(this.env[smoke.bearer] ?? "");
      // The direct database URL carries the migrator's password.
      if (member.service !== undefined)
        this.secretValues.add(this.env[member.service.migrationsUrl] ?? "");
    }

    // Which Workers do not exist yet, and whether every Custom Domain can be reached, before anything ships.
    const fresh = await this.preflight(target, members);

    // A new service the gateway routes ships before the gateway (its service binding needs the Worker to exist) and is
    // smoked through it once the gateway serves; every other member ships after the gateway, smoked through the new one.
    const routed = new Set(gatewayRoutesOf(settings).map((route) => route.member));
    const gateway = members.find(([, member]) => member.gateway === true);
    const early = (key: string, member: Member): boolean =>
      gateway !== undefined && member.gateway !== true && fresh.has(key) && routed.has(key);
    const ordered =
      gateway === undefined
        ? members
        : [
            ...members.filter(([key, member]) => early(key, member)),
            gateway,
            ...members.filter(([key, member]) => member.gateway !== true && !early(key, member)),
          ];
    const deferred: (() => Promise<void>)[] = [];

    const versions: string[] = [];
    for (const [key, member] of ordered) {
      const place = this.place(target, key, member);
      // A Worker that does not exist yet cannot take a version upload: `wrangler deploy` creates it (STA-3722).
      const first = fresh.has(key);
      const { cwd } = place;
      const facts = this.facts.get(key);
      const service = member.service;
      let configPath: string;
      let original: string | undefined;
      let rendered: string;
      let pending: readonly string[] = [];
      if (member.gateway === true) {
        // gen writes the module from every routed service's routes; Runway renders the environment's config.
        configPath = join(this.root, WORKER_GATEWAY.files.deploy);
        const entry = join(this.root, WORKER_GATEWAY.files.entry);
        const plan = gatewayPlanOf(settings, (routedKey) => this.facts.get(routedKey));
        if (this.exportGateway !== undefined) {
          this.say(key, `write the gateway module (gen) for ${plan.services.length} service(s)`);
          await this.exportGateway(this.root, plan);
        }
        if (!existsSync(entry))
          throw new RunwayUnresolvedError(
            `the API gateway has no module at ${WORKER_GATEWAY.files.entry}: deploy with the stackra CLI, which writes it (gen)`,
          );
        rendered = JSON.stringify(
          renderGatewayConfig(
            settings,
            target.environment,
            this.settingsOf(target, key, settings),
            relative(dirname(configPath), entry),
          ),
          null,
          2,
        );
        this.say(key, `render ${WORKER_GATEWAY.files.deploy}`);
      } else if (service === undefined || facts === undefined) {
        this.say(key, `build (turbo run build --filter=./${member.path})`);
        await this.exec("pnpm", this.buildArgs(member), this.root);
        configPath = join(cwd, "wrangler.jsonc");
        original = await readFile(configPath, "utf8");
        rendered = this.render(target, key, this.withIds(key, member, original));
      } else {
        this.say(key, `build the dependencies (turbo run build --filter=./${member.path}^...)`);
        await this.exec(
          "pnpm",
          ["turbo", "run", "build", `--filter=./${member.path}^...`],
          this.root,
        );
        const worker = workerNameOf(service.name, key, target.environment);
        const live =
          facts.durableObjects.length === 0 ? undefined : await this.liveDurableObjects(worker);
        if (live === null)
          throw new RunwayUnresolvedError(
            `${key} binds Durable Objects: set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN_READ (or CLOUDFLARE_API_TOKEN) so Runway reads the live classes before ordering their migrations`,
          );
        pending = durableObjectMigrationsOf(
          facts.durableObjects.map((row) => row.className),
          live,
          key,
        ).pending;
        configPath = join(cwd, WORKER_SERVICE_FILES.deploy);
        rendered = JSON.stringify(
          renderWorkerServiceConfig(facts, service, this.settingsOf(target, key), this.env, {
            name: worker,
            member: key,
            environment: target.environment,
            // wrangler resolves `main` from the config's folder.
            main: relative(dirname(configPath), join(cwd, facts.main)),
            live,
          }),
          null,
          2,
        );
        this.say(
          key,
          `render ${WORKER_SERVICE_FILES.deploy} for ${worker}${pending.length === 0 ? "" : ` (new Durable Object classes: ${pending.join(", ")})`}`,
        );
        // Migrations last before the upload: a config that does not render has changed nothing.
        if (facts.database !== undefined) await this.migrate(target, key, member, service);
      }
      try {
        if (original === undefined) {
          await mkdir(dirname(configPath), { recursive: true });
          await writeFile(configPath, rendered);
        } else if (rendered !== original) await writeFile(configPath, rendered);
        for (const database of member.d1) {
          this.say(key, `apply the D1 migrations of ${database}`);
          await this.exec(
            "pnpm",
            [...WRANGLER, "d1", "migrations", "apply", database, "--remote"],
            cwd,
          );
        }
        // `render` already stripped the JSONC comments and trailing commas: `rendered` is strict JSON.
        const deployed = JSON.parse(rendered) as { name?: string; migrations?: unknown };
        const migrating =
          first ||
          (service === undefined
            ? migrates(
                deployed,
                deployed.migrations === undefined
                  ? undefined
                  : // A hand-written member deployed at 100% before the live tag was read: a failed read (a
                    // token without the scope, the API down) keeps that safe path instead of failing the deploy.
                    await this.liveDurableObjects(deployed.name ?? "").catch((error: unknown) => {
                      this.say(
                        key,
                        `could not read the live migration tag (${errorText(error)}): deploy at 100%`,
                      );
                      return null;
                    }),
              )
            : pending.length > 0);
        const named = this.secretsOf(key, member);
        // The secrets ride the version in a private temporary file: never an argument, removed right after.
        const folder =
          Object.keys(named).length === 0
            ? undefined
            : await mkdtemp(join(tmpdir(), "runway-secrets-"));
        let output: string;
        try {
          const file = folder === undefined ? undefined : join(folder, "secrets.json");
          if (file !== undefined)
            await writeFile(
              file,
              JSON.stringify(
                Object.fromEntries(
                  Object.entries(named).map(([name, from]) => [
                    name,
                    secrets.get(key)?.get(name) ?? this.env[from],
                  ]),
                ),
              ),
              { mode: 0o600 },
            );
          this.say(
            key,
            first
              ? "first deploy at 100% (wrangler deploy: the Worker does not exist yet; it creates it and attaches its Custom Domains)"
              : migrating
                ? "deploy at 100% (wrangler deploy: the config has Durable Object migrations to apply)"
                : "upload a version (wrangler versions upload)",
          );
          output = await this.exec(
            "pnpm",
            this.uploadArgs(sha, this.varsOf(target, key, member).values, {
              migrating,
              file,
              config: place.config,
              secrets: file !== undefined,
            }),
            cwd,
          );
        } finally {
          if (folder !== undefined) await rm(folder, { recursive: true, force: true });
        }
        const version = VERSION.exec(output)?.[1];
        if (version === undefined)
          throw new RunwayUnresolvedError(
            `wrangler ${migrating ? "deploy" : "versions upload"} of ${key} printed no version id`,
          );
        this.say(key, `version ${version} uploaded`);
        const override = `${deployed.name ?? ""}="${version}"`;
        const smokes = this.smokesOf(target, key, member);
        const check = (run: Omit<SmokeRun, "override"> = {}) =>
          this.smokeAll(key, member, smokes, version, { ...run, override });
        if (migrating) {
          // `wrangler deploy` applied the triggers too. A first deploy proves the new version answers; there is no
          // earlier version to go back to, so a failure is reported for a person to act on.
          if (first && early(key, member)) {
            // Smoked through the gateway, which ships next and binds this new Worker (STA-3827).
            this.say(key, `smoke ${version} through the API gateway once it serves`);
            deferred.push(async () => {
              this.say(key, `smoke ${version} through the API gateway`);
              const failure = await check();
              if (failure !== undefined)
                throw new RunwayUnresolvedError(
                  `${key} version ${version} failed its smoke through the API gateway after its first deploy ${failure}; there is no earlier version to go back to`,
                );
            });
          } else if (first) {
            this.say(key, `smoke ${version} after its first deploy`);
            const failure = await check();
            if (failure !== undefined)
              throw new RunwayUnresolvedError(
                `${key} version ${version} failed its smoke after its first deploy ${failure}; there is no earlier version to go back to`,
              );
          } else if (service !== undefined) {
            // A generated service proves the new version answers; a Durable Object migration cannot be undone, so a
            // failure is reported for a person to act on.
            this.say(key, `smoke ${version} after its Durable Object migration`);
            const failure = await check();
            if (failure !== undefined)
              throw new RunwayUnresolvedError(
                `${key} version ${version} failed its smoke after a Durable Object migration ${failure}; a migration cannot be undone, so roll back by hand once the classes are safe`,
              );
          }
          this.say(key, `${version} serves 100%`);
          versions.push(`${key}=${version}`);
          if (member.gateway === true) for (const smoke of deferred.splice(0)) await smoke();
          continue;
        }
        // The preset's rollout counts too.
        const { rollout } = this.settingsOf(target, key);
        const steps =
          target.environment === "production" && rollout !== undefined ? rollout : [100];
        // Every smoke reaches the version by override and must see it answer (STA-2786).
        await this.rollOut(target, key, place, version, steps, sha, check);
        if (service !== undefined) {
          // Cron Triggers and queue consumers belong to the Worker, not a version: they follow it once it serves.
          this.say(key, "move the Cron Triggers and queue consumers (wrangler triggers deploy)");
          await this.exec("pnpm", this.triggersArgs(place), cwd);
        }
        this.say(key, `${version} serves 100%`);
        versions.push(`${key}=${version}`);
        if (member.gateway === true) for (const smoke of deferred.splice(0)) await smoke();
      } finally {
        if (original === undefined) await rm(configPath, { force: true });
        else if (rendered !== original) await writeFile(configPath, original);
      }
    }
    return { target: target.id, sha, reference: versions.join(",") };
  }

  /**
   * Up when every member serves `record.sha` and its smoke URLs answer from the version the record names. A version
   * uploaded before the proof (any rollback target older than STA-2786) names none: its answers must still be 2xx,
   * and Cloudflare's own deployment must show that version at 100%. An answer naming another version is down.
   */
  override async verify(target: DeployTarget, record: DeployRecord): Promise<HealthReport> {
    const current = await this.current(target);
    if (current !== record.sha)
      return {
        status: HealthStatus.Down,
        detail: `${target.id} serves ${current ?? "no single commit"}, not ${record.sha}`,
      };
    const versions = this.versionsOf(record.reference);
    const notes: string[] = [];
    for (const [key, member] of this.membersOf(target)) {
      const version = versions.get(key);
      // A record from before the gateway names no gateway version (STA-3827).
      if (version === undefined && member.gateway === true) continue;
      if (version === undefined)
        return {
          status: HealthStatus.Down,
          detail: `${key} has no recorded version to prove its smoke against`,
        };
      const legacy = new Set<string>();
      this.say(key, `verify ${version} (${record.sha})`);
      const failure = await this.smokeAll(
        key,
        member,
        this.smokesOf(target, key, member),
        version,
        { legacy },
      );
      if (failure !== undefined)
        return { status: HealthStatus.Down, detail: `${key} smoke ${failure}` };
      if (legacy.size === 0) continue;
      const split = await this.deploymentSplit(this.place(target, key, member));
      const unnamed = `${key} smoke ${[...legacy].join(", ")} named no version`;
      if (split?.find((served) => served.version_id === version)?.percentage !== 100)
        return {
          status: HealthStatus.Down,
          detail: `${unnamed}, and Cloudflare's deployment serves ${
            split === undefined || split.length === 0
              ? "nothing"
              : split.map((served) => `${served.version_id}@${served.percentage}`).join(" ")
          }, not ${version}@100`,
        };
      notes.push(
        `${unnamed} (a version older than the proof); Cloudflare serves ${version} at 100%`,
      );
    }
    return notes.length === 0
      ? { status: HealthStatus.Up }
      : { status: HealthStatus.Up, detail: notes.join("; ") };
  }

  /** Every member back to the version recorded for `to.sha`. */
  override async rollback(target: DeployTarget, to: DeployRecord): Promise<DeployRecord> {
    const versions = this.versionsOf(to.reference);
    // A record from before the gateway names no gateway version: the gateway stays as it is (STA-3827).
    const members = this.membersOf(target).filter(
      ([key, member]) => member.gateway !== true || versions.has(key),
    );
    const missing = members.filter(([key]) => !versions.has(key)).map(([key]) => key);
    if (missing.length > 0)
      throw new RunwayUnresolvedError(
        `${target.id} has no recorded version of ${missing.join(", ")} for ${to.sha}`,
      );
    for (const [key, member] of members) {
      this.say(key, `roll back to ${versions.get(key) ?? ""} (${to.sha})`);
      const place = this.place(target, key, member);
      await this.exec(
        "pnpm",
        [...WRANGLER, "rollback", versions.get(key) ?? "", "--message", to.sha, ...place.select],
        place.cwd,
      );
      this.say(key, `rolled back to ${versions.get(key) ?? ""}`);
    }
    return { target: target.id, sha: to.sha, reference: to.reference };
  }

  /**
   * Per member (of any kind), what runway.yaml renders against what Cloudflare reports (ADR 0519 decision 7). Reads
   * only, with `CLOUDFLARE_API_TOKEN_READ`; changes nothing. A generated service member is left out: its config is
   * rendered at deploy from gen's facts and the job's ids, so there is no committed config to compare.
   */
  async drift(target: DeployTarget): Promise<WorkerDrift[]> {
    const token = this.env["CLOUDFLARE_API_TOKEN_READ"];
    if (!token)
      throw new RunwayUnresolvedError(
        "Set CLOUDFLARE_API_TOKEN_READ (a read-only token) to read drift",
      );
    const settings = CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.parse(target.settings);
    const drifts: WorkerDrift[] = [];
    for (const [key, member] of Object.entries(settings.members)) {
      if (this.only.length > 0 && !this.only.includes(key)) continue;
      if (member.service !== undefined) continue;
      const config = await readFile(join(this.root, member.path, "wrangler.jsonc"), "utf8");
      const rendered = JSON.parse(this.render(target, key, config)) as Record<string, unknown>;
      const worker = String(rendered["name"]);
      const account = String(rendered["account_id"] ?? this.env["CLOUDFLARE_ACCOUNT_ID"] ?? "");
      if (!/^[0-9a-f]{32}$/.test(account))
        throw new RunwayUnresolvedError(
          `${key} has no account_id in wrangler.jsonc or CLOUDFLARE_ACCOUNT_ID`,
        );
      const base = `/accounts/${account}/workers/scripts/${encodeURIComponent(worker)}`;
      const [script, subdomain] = await Promise.all([
        this.read(`${base}/settings`, token),
        this.read(`${base}/subdomain`, token),
      ]);
      const live = {
        ...script,
        workers_dev: subdomain["enabled"],
        preview_urls: subdomain["previews_enabled"],
      };
      drifts.push({ member: key, worker, rows: diffWorkerSettings(rendered, live) });
    }
    return drifts;
  }

  /** The commit every member serves, or `null` when they differ or one was never deployed by runway. */
  override async current(target: DeployTarget): Promise<string | null> {
    const shas = new Set<string | null>();
    for (const [key, member] of this.membersOf(target)) {
      const place = this.place(target, key, member);
      const output = await this.run(
        "pnpm",
        [...WRANGLER, "deployments", "list", "--json", ...place.select],
        { cwd: place.cwd },
      );
      shas.add(this.latestSha(output));
    }
    const [sha] = shas;
    return shas.size === 1 && sha !== undefined ? sha : null;
  }

  /**
   * The plan of the product's API gateway (STA-3827): gen writes its module and Runway its config (no command), then it
   * uploads, stages and promotes like any Worker. It has no build, no migration, no secret and no trigger.
   */
  private planGateway(
    target: DeployTarget,
    key: string,
    member: Member,
    sha: string,
  ): readonly DeployStep[] {
    const place = this.place(target, key, member);
    const cwd = place.cwd;
    return [
      {
        command: "pnpm",
        args: this.uploadArgs(sha, [], { config: place.config, secrets: false }),
        cwd,
      },
      {
        command: "pnpm",
        args: this.deployVersionArgs(
          [
            ["$SERVING", 100],
            ["$VERSION", 0],
          ],
          STAGED(sha),
          place,
        ),
        cwd,
      },
      { command: "pnpm", args: this.deployVersionArgs([["$VERSION", 100]], sha, place), cwd },
    ];
  }

  /**
   * The plan of one generated service member: build its dependencies, export its Workers build and migrate
   * (`workerServiceSteps`), upload with the rendered config, stage, promote, then move its triggers. Away from a
   * checkout with exported facts, the migration step is planned and the versioned path is shown.
   */
  private planService(
    target: DeployTarget,
    key: string,
    member: Member,
    sha: string,
  ): readonly DeployStep[] {
    const service = member.service;
    if (service === undefined) return [];
    const place = this.place(target, key, member);
    const facts = this.factsOnDisk(member);
    const cwd = place.cwd;
    return [
      // The service itself is bundled by wrangler at upload; its workspace dependencies are built first.
      {
        command: "pnpm",
        args: ["turbo", "run", "build", `--filter=./${member.path}^...`],
        cwd: this.root,
      },
      ...workerServiceSteps(target, key, member.path, service, facts).map((step) => ({
        ...step,
        cwd: join(this.root, step.cwd ?? ""),
      })),
      {
        command: "pnpm",
        args: this.uploadArgs(sha, this.planVars(target, key, member), {
          config: place.config,
          secrets:
            facts === undefined || Object.keys(this.secretsOf(key, member, facts)).length > 0,
        }),
        cwd,
      },
      {
        command: "pnpm",
        args: this.deployVersionArgs(
          [
            ["$SERVING", 100],
            ["$VERSION", 0],
          ],
          STAGED(sha),
          place,
        ),
        cwd,
      },
      { command: "pnpm", args: this.deployVersionArgs([["$VERSION", 100]], sha, place), cwd },
      { command: "pnpm", args: this.triggersArgs(place), cwd },
    ];
  }

  /** Prints one phase line of member `key`, masked. */
  private say(key: string, text: string): void {
    this.log(this.mask(`runway: ${key}: ${text}`));
  }

  /** `text` with every secret value of the deploy and the Cloudflare tokens masked. */
  private mask(text: string): string {
    return maskSecrets(text, [
      ...this.secretValues,
      ...ALWAYS_MASKED.map((name) => this.env[name] ?? ""),
    ]);
  }

  /**
   * Runs one deploy command with its output streamed to `log` line by line, masked, and answers its standard output.
   * A failure whose message carries a secret is thrown again with it masked.
   */
  private async exec(
    command: string,
    args: readonly string[],
    cwd: string,
    env?: Readonly<Record<string, string>>,
  ): Promise<string> {
    const once = () =>
      this.run(command, args, {
        cwd,
        ...(env === undefined ? {} : { env }),
        onLine: (line) => this.log(this.mask(`  | ${line}`)),
      });
    try {
      // Only wrangler talks to the platform: a transient answer there is retried with backoff, anything else is not.
      if (args[0] !== WRANGLER[0] || args[1] !== WRANGLER[1]) return await once();
      return await withTransientRetry(once, {
        label: `wrangler ${args.slice(2, 4).join(" ")}`,
        delaysMs: this.retryDelaysMs,
        sleep: this.sleep,
        log: (line) => this.log(this.mask(line)),
      });
    } catch (error) {
      const message = errorText(error);
      const masked = this.mask(message);
      if (masked === message) throw error;
      // oxlint-disable-next-line eslint/preserve-caught-error -- the caught error carries the secret this masks; attached as the cause, it would print with it
      throw new Error(masked);
    }
  }

  /** `turbo run build` of one member, with what it depends on. */
  private buildArgs(member: Member): string[] {
    return ["turbo", "run", "build", `--filter=./${member.path}`];
  }

  /**
   * `wrangler versions upload` (or `wrangler deploy` when migrating) with the commit as its message, the rendered
   * `config` of a generated service, each of `vars` (name and value, `workerVarsOf`) and, when `secrets`, the secrets
   * from `file`.
   */
  private uploadArgs(
    sha: string,
    vars: WorkerVars["values"],
    options: {
      readonly migrating?: boolean | undefined;
      readonly file?: string | undefined;
      readonly config?: string | undefined;
      readonly secrets: boolean;
    },
  ): string[] {
    return [
      ...WRANGLER,
      ...(options.migrating === true ? ["deploy"] : ["versions", "upload"]),
      ...(options.config === undefined ? [] : ["--config", options.config]),
      "--message",
      sha,
      ...vars.flatMap(([name, value]) => ["--var", `${name}:${value}`]),
      ...(options.secrets ? ["--secrets-file", options.file ?? "<secrets-file>"] : []),
    ];
  }

  /** `wrangler triggers deploy` of a generated service: its Cron Triggers and queue consumers, from its config. */
  private triggersArgs(place: Place): string[] {
    return [
      ...WRANGLER,
      "triggers",
      "deploy",
      ...(place.config === undefined ? place.select : ["--config", place.config]),
    ];
  }

  /** `wrangler versions deploy <id>@<percent>... --message <message>`. */
  private deployVersionArgs(
    split: readonly (readonly [string, number])[],
    message: string,
    place?: Place,
  ): string[] {
    return [
      ...WRANGLER,
      "versions",
      "deploy",
      ...split.map(([id, percent]) => `${id}@${percent}`),
      "--message",
      message,
      "--yes",
      ...(place?.select ?? []),
    ];
  }

  /** `key=version` entries of a record's reference, by member key. */
  private versionsOf(reference: string): Map<string, string> {
    return new Map(
      reference
        .split(",")
        .filter((entry) => entry.includes("="))
        .map((entry) => entry.split("=", 2) as [string, string]),
    );
  }

  /**
   * The versions of the Worker's current deployment with their share of traffic, or `undefined` for a Worker that was
   * never deployed (Cloudflare's code 10007). Any other failure (a wrong account, a renamed Worker) throws.
   */
  private async deploymentSplit(
    place: Place,
  ): Promise<readonly { version_id: string; percentage: number }[] | undefined> {
    const status = await this.run(
      "pnpm",
      [...WRANGLER, "deployments", "status", "--json", ...place.select],
      { cwd: place.cwd },
    ).catch((error: unknown) => {
      if (NOT_FOUND.test(String(error))) return undefined;
      throw error;
    });
    if (status === undefined) return undefined;
    return (
      JSON.parse(status.slice(status.indexOf("{"))) as {
        versions?: { version_id: string; percentage: number }[];
      }
    ).versions;
  }

  /** The version serving most of the Worker's traffic, or `undefined` for a Worker that was never deployed. */
  private async servingVersion(place: Place): Promise<string | undefined> {
    return (await this.deploymentSplit(place))?.toSorted((a, b) => b.percentage - a.percentage)[0]
      ?.version_id;
  }

  /**
   * Adds `version` to the deployment at 0% and smokes it there, then moves traffic to it in `planned` steps, the rest
   * staying on the version that served before, with a smoke after each step; a failed step puts that version back.
   */
  private async rollOut(
    target: DeployTarget,
    key: string,
    place: Place,
    version: string,
    planned: readonly number[],
    sha: string,
    check: (run?: Omit<SmokeRun, "override">) => Promise<string | undefined>,
  ): Promise<void> {
    const { cwd } = place;
    const before = await this.servingVersion(place);
    if (before === undefined) {
      // A first deploy has no version to stage beside or go back to: it moves at once, then proves itself.
      this.say(key, `first deploy: ${version} at 100% (no earlier version to stage beside)`);
      await this.exec("pnpm", this.deployVersionArgs([[version, 100]], sha, place), cwd);
      this.say(key, `smoke ${version} after its first deploy`);
      const failure = await check();
      if (failure !== undefined)
        throw new RunwayUnresolvedError(
          `${key} version ${version} failed its smoke after its first deploy ${failure}; there is no earlier version to go back to`,
        );
      return;
    }
    // Cloudflare honours a version override only for a version in the current deployment and routes any other request
    // as usual, to `before`: so the version joins the deployment at 0% first, or its smoke would check `before`.
    this.say(key, `stage ${version} at 0% beside ${before} at 100% for its smoke`);
    await this.exec(
      "pnpm",
      this.deployVersionArgs(
        [
          [before, 100],
          [version, 0],
        ],
        STAGED(sha),
        place,
      ),
      cwd,
    );
    this.say(key, `0% smoke of ${version}`);
    const staged = await check();
    if (staged === undefined) this.say(key, `0% smoke of ${version} passed`);
    // No traffic moves unless the promotion's holds and a margin still fit before the job's deadline.
    const { deadline } = this;
    const holds = (planned.length - 1) * ROLLOUT_HOLD_MS;
    const late =
      staged === undefined &&
      deadline !== undefined &&
      this.now() + holds + PROMOTION_MARGIN_MS > deadline
        ? `the job's deadline leaves ${Math.max(0, Math.floor((deadline - this.now()) / 60_000))} min, and the promotion holds ${holds / 60_000} min`
        : undefined;
    if (staged !== undefined || late !== undefined) {
      // No traffic moved; the version leaves the deployment, so no override reaches it any more.
      this.say(
        key,
        `${staged === undefined ? `not promoted: ${late ?? ""}` : `0% smoke failed: ${staged}`}; take ${version} out of the deployment, no traffic moved`,
      );
      const left = await this.exec(
        "pnpm",
        this.deployVersionArgs([[before, 100]], UNSTAGED(sha), place),
        cwd,
      ).then(
        () => "",
        (error: unknown) => `; taking it out of the deployment failed too (${errorText(error)})`,
      );
      throw new RunwayUnresolvedError(
        late === undefined
          ? `${key} version ${version} failed its 0% smoke ${staged ?? ""}; no traffic moved${left}`
          : `${key} version ${version} passed its 0% smoke but was not promoted: ${late}; no traffic moved${left}`,
      );
    }
    // A step's smoke stops retrying at the deadline, less the margin the rollback needs.
    const until = deadline === undefined ? undefined : deadline - PROMOTION_MARGIN_MS / 3;
    let moved = false;
    try {
      for (const [index, percent] of planned.entries()) {
        this.say(
          key,
          `rollout step ${index + 1}/${planned.length}: ${version} at ${percent}%${percent === 100 ? "" : `, ${before} at ${100 - percent}%`}`,
        );
        await this.exec(
          "pnpm",
          this.deployVersionArgs(
            percent === 100
              ? [[version, 100]]
              : [
                  [version, percent],
                  [before, 100 - percent],
                ],
            // Only the 100% step is a bare SHA: `current` names the commit that serves most of the traffic.
            percent === 100 ? sha : STEPPED(sha, percent),
            place,
          ),
          cwd,
        );
        moved = true;
        if (index < planned.length - 1) {
          this.say(
            key,
            `hold ${percent}% for ${ROLLOUT_HOLD_MS / 60_000} min (until ${new Date(this.now() + ROLLOUT_HOLD_MS).toISOString()})`,
          );
          await this.sleep(ROLLOUT_HOLD_MS);
        }
        // Each step ends in a smoke of the new version, the 100% one included.
        this.say(key, `smoke ${version} at ${percent}%`);
        const failure = await check({
          attempts: this.stepSmokeAttempts,
          ...(until === undefined ? {} : { until }),
        });
        if (failure !== undefined)
          throw new RunwayUnresolvedError(
            `${version} failed its smoke at ${percent}% (${failure})`,
          );
        this.say(key, `smoke ${version} at ${percent}% passed`);
      }
    } catch (error) {
      if (!moved) throw error;
      // Production is split or moved: put the previous version back at 100% before failing.
      this.say(key, `roll back to ${before}: ${errorText(error)}`);
      const back = await this.exec(
        "pnpm",
        [...WRANGLER, "rollback", before, "--message", ROLLED_BACK(sha, before), ...place.select],
        cwd,
      ).then(
        () => `${version} rolled back to ${before}`,
        (rollbackError: unknown) =>
          `${version} could NOT be rolled back to ${before} (${errorText(rollbackError)}); traffic may still be split between ${version} and ${before}`,
      );
      this.say(key, back);
      throw new RunwayDeployFailedError(target.id, [
        {
          record: { target: target.id, sha, reference: `${key}=${before}` },
          report: { status: HealthStatus.Down, detail: `${back}: ${errorText(error)}` },
        },
      ]);
    }
  }

  /**
   * What is wrong with the first failing smoke check of `member` (each retried), or `undefined` when every check
   * answers 2xx from `version`: each answer's `x-stackra-version`, or for a `route` member its `/-/version` read
   * before and after the checks, must name it (STA-2786). `run.override` routes every request to that version;
   * `run.attempts` and `run.until` bound each check's retries; `run.legacy` (verify) accepts an answer naming none.
   */
  private async smokeAll(
    key: string,
    member: Member,
    smokes: readonly Smoke[],
    version: string,
    run: SmokeRun = {},
  ): Promise<string | undefined> {
    if (smokes.length === 0)
      return `proves no version: the member lists no smoke check to reach ${version} with`;
    // A bearer is masked in every line from here on, also in `verify`, which runs without `apply`.
    for (const smoke of smokes)
      if (smoke.bearer !== undefined) this.secretValues.add(this.env[smoke.bearer] ?? "");
    const { override, legacy } = run;
    const pin: Record<string, string> =
      override === undefined ? {} : { [WORKER_VERSION.override]: override };
    const routed = member.versionProof === WorkerVersionProof.Route;
    const proof = (route: boolean): Proof => ({
      version,
      route,
      ...(legacy === undefined ? {} : { legacy }),
    });
    // A Worker whose answers are static assets names its version at one route, read on each smoke host.
    const proveRoute = async (): Promise<string | undefined> => {
      for (const origin of new Set(smokes.map((smoke) => new URL(smoke.url).origin))) {
        const failure = await this.probe(
          key,
          `${origin}${WORKER_VERSION.route}`,
          pin,
          proof(true),
          run,
        );
        if (failure !== undefined) return failure;
      }
      return undefined;
    };
    if (routed) {
      const failure = await proveRoute();
      if (failure !== undefined) return failure;
    }
    for (const smoke of smokes) {
      const headers: Record<string, string> = {
        ...pin,
        ...(smoke.bearer === undefined
          ? {}
          : { authorization: `Bearer ${this.env[smoke.bearer] ?? ""}` }),
      };
      const failure = await this.probe(
        key,
        smoke.url,
        headers,
        routed ? undefined : proof(false),
        run,
      );
      if (failure !== undefined) return failure;
    }
    return routed ? proveRoute() : undefined;
  }

  /**
   * One smoke check, retried while it is not 2xx (a new domain's certificate) and, for at most `proofAttempts`, while
   * another version answers (a deployment still reaching the edge; a route member's `/-/version` answering 404 is a
   * version without the route): what is wrong with its last answer, or `undefined`. It stops after `run.attempts`
   * (`smokeAttempts`) attempts, and makes no new attempt after `run.until`. Each attempt prints one line of `key`.
   */
  private async probe(
    key: string,
    url: string,
    headers: Record<string, string>,
    proof: Proof | undefined,
    run: SmokeRun = {},
  ): Promise<string | undefined> {
    const limit = run.attempts ?? this.smokeAttempts;
    let status: string | undefined;
    let attempts = 0;
    let others = 0;
    while (attempts < limit && others < this.proofAttempts) {
      if (attempts > 0) {
        if (run.until !== undefined && this.now() + this.smokeIntervalMs >= run.until) break;
        await this.sleep(this.smokeIntervalMs);
      }
      attempts += 1;
      let wrong = false;
      status = await this.fetch(url, headers).then(
        async (answer) => {
          if (proof === undefined) return answer.ok ? undefined : `answered ${answer.status}`;
          const routeMissing = proof.route && answer.status === 404;
          // A version older than the proof names none; only verify accepts that, and asks Cloudflare instead.
          if (
            proof.legacy !== undefined &&
            !answer.headers.get(WORKER_VERSION.header) &&
            (answer.ok || routeMissing)
          ) {
            proof.legacy.add(url);
            return undefined;
          }
          if (routeMissing) {
            wrong = true;
            return `answered 404: a version without the ${WORKER_VERSION.route} route answered, not ${proof.version}`;
          }
          if (!answer.ok) return `answered ${answer.status}`;
          const problem = servedVersionProblem(proof.version, {
            header: answer.headers.get(WORKER_VERSION.header),
            route: proof.route,
            body: proof.route ? await this.bodyOf(answer) : undefined,
          });
          wrong = problem !== undefined;
          return problem;
        },
        (error: unknown) => `failed: ${errorText(error)}`,
      );
      this.say(key, `smoke ${url} attempt ${attempts}/${limit}: ${status ?? "ok"}`);
      if (status === undefined) return undefined;
      if (wrong) others += 1;
    }
    return `${url} ${status ?? "was not reached"} after ${attempts} attempts`;
  }

  /** A smoke answer's JSON body, or `undefined` when it is not JSON. */
  private async bodyOf(answer: SmokeAnswer): Promise<unknown> {
    try {
      return JSON.parse(await answer.text()) as unknown;
    } catch {
      return undefined;
    }
  }

  /** The members of `target`'s kind (and `only`), in runway.yaml order. */
  private membersOf(target: DeployTarget): [string, Member][] {
    const result = CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.safeParse(target.settings);
    if (!result.success)
      throw new RunwayInvalidError(
        "runway.yaml",
        result.error.issues.map((issue) => ({
          path: [SETTINGS_PATH, ...issue.path.map(String)].join("."),
          message: issue.message,
        })),
      );
    const members: [string, Member][] = Object.entries(result.data.members).filter(
      ([key, member]) =>
        member.kind === target.kind && (this.only.length === 0 || this.only.includes(key)),
    );
    const gateway = this.gatewayMember(target, result.data);
    if (gateway !== undefined && (this.only.length === 0 || this.only.includes(WORKER_GATEWAY.key)))
      members.push([WORKER_GATEWAY.key, gateway]);
    if (members.length === 0)
      throw new RunwayUnresolvedError(
        `${SETTINGS_PATH}.members has no ${target.kind} member${this.only.length === 0 ? "" : ` among ${this.only.join(", ")}`}`,
      );
    return members;
  }

  /**
   * The product's API gateway as a member of the services kind (STA-3827), or `undefined` when there is none to ship:
   * the gateway is off, it routes no service, or in this environment it has no API host and every routed service is
   * public (each answers on its own host, so a gateway would serve nothing new). Its wrangler commands run in the
   * first routed service's folder, whose `wrangler` dev dependency every generated service has; it has no vars, no
   * secrets and no build.
   */
  private gatewayMember(
    target: DeployTarget,
    settings: CloudflareWorkersSettings,
  ): Member | undefined {
    if (target.kind !== DeployKind.Services) return undefined;
    const routes = gatewayRoutesOf(settings);
    const first = routes[0] === undefined ? undefined : settings.members[routes[0].member];
    if (first === undefined) return undefined;
    const hosted =
      (this.settingsOf(target, WORKER_GATEWAY.key, settings).customDomains ?? []).length > 0;
    const shielded = routes.some(({ member }) => {
      const entry = settings.members[member];
      return entry !== undefined && isPrivateWorkerMember(entry);
    });
    if (!hosted && !shielded) return undefined;
    const parsed = CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.shape.members.parse({
      [WORKER_GATEWAY.key]: { path: first.path, kind: DeployKind.Services },
    })[WORKER_GATEWAY.key];
    return parsed === undefined ? undefined : { ...parsed, public: true, gateway: true };
  }

  /**
   * Refuses an unset id or secret, an id wrangler would not accept or a member with no smoke, before anything ships.
   * For a generated service it also renders its bindings once (every unset or malformed id of its `service` block),
   * checks the direct database URL its migrations need and that its facts name the version proof Runway checks.
   */
  private checkValues(target: DeployTarget, key: string, member: Member): void {
    const smokes = this.smokesOf(target, key, member);
    const domains = this.customDomainsOf(target, key);
    const issues: { path: string; message: string }[] = [
      ...Object.keys(member.ids)
        .filter((name) => !ID.test(this.env[name] ?? ""))
        .map((name) => ({
          path: `${SETTINGS_PATH}.members.${key}.ids.${name}`,
          message: `Set ${name} to the real id in the deploy job's environment`,
        })),
      ...(this.runways === undefined ? Object.values(this.secretsOf(key, member)) : [])
        .filter((name) => (this.env[name] ?? "") === "")
        .map((name) => ({
          path: `${SETTINGS_PATH}.members.${key}.secrets`,
          message: `Set ${name} in the deploy job's environment (.github/actions/secrets-decrypt in CI)`,
        })),
      // Every deploy step proves the version under test answers, so a member without a smoke check cannot ship.
      ...(smokes.length === 0
        ? [
            {
              path: `${SETTINGS_PATH}.members.${key}.smoke`,
              message:
                member.service === undefined
                  ? "List a smoke check: every deploy step proves the new version answers it"
                  : member.gateway === true
                    ? "Give the API gateway its host in this environment (gateway.environments.<env>.customDomains): its probes and every private service's are smoked there"
                    : "List a smoke check, or give the API gateway its host in this environment (gateway.environments.<env>.customDomains): a private service's probes are smoked through it under its mount",
            },
          ]
        : []),
      ...smokes
        .flatMap((smoke) => (smoke.bearer === undefined ? [] : [smoke.bearer]))
        .filter((name) => (this.env[name] ?? "") === "")
        .map((name) => ({
          path: `${SETTINGS_PATH}.members.${key}.smoke`,
          message: `Set ${name} in the deploy job's environment (the smoke bearer)`,
        })),
      // A smoke host the Worker does not declare proves nothing about this Worker (STA-3722).
      ...(domains.length === 0 ? [] : smokes)
        .filter((smoke) => !domains.includes(new URL(smoke.url).hostname))
        .map((smoke) => ({
          path: `${SETTINGS_PATH}.members.${key}.smoke`,
          message: `${smoke.url} is on none of the member's Custom Domains (${domains.join(", ")}): smoke a host the Worker declares`,
        })),
    ];
    // Every non-secret config the app declares must have a value: a var left unset fails here, not in production.
    issues.push(...this.varsOf(target, key, member).issues);
    const facts = this.facts.get(key);
    const service = member.service;
    if (service !== undefined && facts !== undefined) {
      try {
        // The ids alone: the live Durable Object state orders the migrations later, at the deploy.
        renderWorkerBindings(facts, service, this.env, {
          member: key,
          environment: target.environment,
          live: undefined,
        });
      } catch (error) {
        if (!(error instanceof RunwayInvalidError)) throw error;
        issues.push(...error.issues.map((issue) => ({ ...issue })));
      }
      if (facts.database !== undefined && (this.env[service.migrationsUrl] ?? "") === "")
        issues.push({
          path: `${SETTINGS_PATH}.members.${key}.service.migrationsUrl`,
          message: `Set ${service.migrationsUrl} (the direct, non-Hyperdrive database URL the migrations run over) in the deploy job's environment`,
        });
      // Router parity: the Worker names its version the way every smoke reads it (STA-2786).
      if (
        facts.versionProof.header !== WORKER_VERSION.header ||
        facts.versionProof.route !== WORKER_VERSION.route
      )
        issues.push({
          path: `${SETTINGS_PATH}.members.${key}.service`,
          message: `the build names its version in ${facts.versionProof.header} and ${facts.versionProof.route}, not ${WORKER_VERSION.header} and ${WORKER_VERSION.route}: regenerate it with a matching @stackra/gen`,
        });
    }
    if (issues.length > 0) throw new RunwayInvalidError("deploy environment", issues);
  }

  /** The Custom Domains of member `key` in the target's environment, the main host first. */
  private customDomainsOf(target: DeployTarget, key: string): readonly string[] {
    return this.settingsOf(target, key).customDomains ?? [];
  }

  /**
   * Before anything ships (STA-3722): the keys of the members whose Worker does not exist yet (Cloudflare's code
   * 10007), which go out through `wrangler deploy`; and each Custom Domain read in public DNS. It refuses, naming the
   * record the owner must change, a Custom Domain that is a CNAME to another host (wrangler, run without a terminal,
   * replaces such a record when it attaches the domain, and that record is not Runway's). A domain with no record on a
   * Worker that exists (a version upload attaches no Custom Domain, so no smoke could reach it) is attached through the
   * Workers custom-domain API, which creates its proxied record (STA-3856), once every member passed; without the
   * account id and the deploy token it is refused, naming the domain the owner attaches. On a first deploy a domain with
   * no record is attached by `wrangler deploy`, which adds its proxied record. A failed lookup is a line.
   */
  private async preflight(
    target: DeployTarget,
    members: readonly (readonly [string, Member])[],
  ): Promise<ReadonlySet<string>> {
    const fresh = new Set<string>();
    const issues: { path: string; message: string }[] = [];
    // The domains to attach once every member passed, so a refusal leaves nothing attached.
    const attach: { key: string; domain: string; worker: string; account: string }[] = [];
    const token = this.env["CLOUDFLARE_API_TOKEN"] ?? "";
    for (const [key, member] of members) {
      const place = this.place(target, key, member);
      const exists = (await this.deploymentSplit(place)) !== undefined;
      if (!exists) {
        fresh.add(key);
        this.say(
          key,
          "the Worker does not exist yet: its first deploy creates it (wrangler deploy)",
        );
      }
      const path = `${SETTINGS_PATH}.members.${key}.customDomains`;
      for (const domain of this.customDomainsOf(target, key)) {
        const records = await this.resolveHost(domain);
        if (records.cname !== undefined)
          issues.push({
            path,
            message: `${domain} is a CNAME to ${records.cname}, not a Custom Domain of this Worker: wrangler would replace that DNS record without asking, and DNS is the owner's. The owner deletes the record (CNAME ${domain} -> ${records.cname}), then re-runs the deploy`,
          });
        else if (records.found === false && exists) {
          const worker = await this.workerOf(target, key, member, place);
          if (worker !== undefined && token !== "")
            attach.push({ key, domain, worker: worker.name, account: worker.account });
          else
            issues.push({
              path,
              message: `${domain} has no DNS record, so it is attached to no Worker, and a version upload attaches no Custom Domain: no smoke could reach it. The owner attaches ${domain} as a Custom Domain of the Worker (Cloudflare adds its proxied AAAA 100:: record), then re-runs the deploy, or sets CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN so Runway attaches it`,
            });
        } else if (records.found === false)
          this.say(
            key,
            `${domain} has no DNS record yet: the first deploy attaches it as a Custom Domain`,
          );
        else if (records.found === undefined)
          this.say(key, `could not resolve ${domain}; its smoke will tell`);
      }
    }
    if (issues.length > 0) throw new RunwayInvalidError("deploy environment", issues);
    for (const { key, domain, worker, account } of attach) {
      this.say(
        key,
        `${domain} has no DNS record: attach it as a Custom Domain of ${worker} (Workers custom-domain API; Cloudflare adds its proxied record)`,
      );
      // oxlint-disable-next-line no-await-in-loop -- reason: each line is printed before its own attach
      await this.attachDomain(account, domain, worker, token);
    }
    return fresh;
  }

  /**
   * The name and account of member `key`'s Worker, for attaching a Custom Domain (STA-3856): a generated service's or
   * the gateway's name is the one its commands pass (`--name`); a hand-written member's is its rendered
   * `wrangler.jsonc`'s `name`. The account is `CLOUDFLARE_ACCOUNT_ID`, else the config's `account_id`. `undefined`
   * when either cannot be known, which the caller refuses as before.
   */
  private async workerOf(
    target: DeployTarget,
    key: string,
    member: Member,
    place: Place,
  ): Promise<{ name: string; account: string } | undefined> {
    let name = place.select[0] === "--name" ? place.select[1] : undefined;
    let account = this.env["CLOUDFLARE_ACCOUNT_ID"] ?? "";
    if (name === undefined) {
      const file = join(this.root, member.path, "wrangler.jsonc");
      if (!existsSync(file)) return undefined;
      const rendered = JSON.parse(this.render(target, key, await readFile(file, "utf8"))) as {
        name?: unknown;
        account_id?: unknown;
      };
      name = typeof rendered.name === "string" ? rendered.name : undefined;
      if (account === "" && typeof rendered.account_id === "string") account = rendered.account_id;
    }
    return name === undefined || name === "" || !ACCOUNT.test(account)
      ? undefined
      : { name, account };
  }

  /** Where `member`'s wrangler commands run and how they name its Worker (see `Place`). */
  private place(target: DeployTarget, key: string, member: Member): Place {
    const cwd = join(this.root, member.path);
    if (member.gateway === true)
      return {
        cwd,
        select: [
          "--name",
          gatewayWorkerNameOf(
            CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.parse(target.settings),
            target.environment,
          ),
        ],
        config: relative(cwd, join(this.root, WORKER_GATEWAY.files.deploy)),
      };
    if (member.service === undefined) return { cwd, select: [] };
    return {
      cwd,
      select: ["--name", workerNameOf(member.service.name, key, target.environment)],
      config: WORKER_SERVICE_FILES.deploy,
    };
  }

  /**
   * The non-secret vars `member`'s version is uploaded with, from its runway's vars and the target entry's `vars` and
   * `optionalVars`, with the refusals and warnings of `workerVarsOf` (STA-3696).
   */
  private varsOf(target: DeployTarget, key: string, member: Member): WorkerVars {
    // The gateway reads no var: its folder is a service's, whose runway vars are that service's own.
    if (member.gateway === true) return { values: [], issues: [], warnings: [] };
    return workerVarsOf({
      key,
      path: member.path,
      vars: member.vars,
      optionalVars: member.optionalVars,
      passedElsewhere: [
        ...Object.keys(this.secretsOf(key, member)),
        ...Object.keys(member.service?.secretsStore?.secrets ?? {}),
        ...(member.service === undefined ? [] : [member.service.migrationsUrl]),
      ],
      environment: target.environment,
      runways: this.runways,
      env: this.env,
    });
  }

  /**
   * The vars a plan prints: the same names as a deploy, a literal runway value as written and every value read from
   * the job's environment as `$NAME`, since a plan reads no value.
   */
  private planVars(target: DeployTarget, key: string, member: Member): WorkerVars["values"] {
    if (member.gateway === true) return [];
    const placeholders = new Proxy<Record<string, string>>(
      {},
      { get: (_, name) => (typeof name === "string" ? `$${name}` : undefined) },
    );
    return workerVarsOf({
      key,
      path: member.path,
      vars: member.vars,
      optionalVars: member.optionalVars,
      passedElsewhere: [],
      environment: target.environment,
      runways: this.runways,
      env: placeholders,
    }).values;
  }

  /**
   * The secrets `member`'s version carries, secret name to the job variable it is read from: a hand-written member's
   * `secrets`; for a generated service, every `@Secret` name of its facts (less those moved to the Secrets Store and
   * the direct database URL, which only the migrate step reads), with the member's own `secrets` mapping on top.
   */
  private secretsOf(
    key: string,
    member: Member,
    facts: WorkerBuildFacts | undefined = this.facts.get(key),
  ): Readonly<Record<string, string>> {
    const service = member.service;
    if (service === undefined || facts === undefined) return member.secrets;
    const stored = new Set(Object.keys(service.secretsStore?.secrets ?? {}));
    return {
      ...Object.fromEntries(
        facts.secrets
          .filter((name) => !stored.has(name) && name !== service.migrationsUrl)
          .map((name) => [name, name]),
      ),
      ...member.secrets,
    };
  }

  /**
   * The smoke checks of `member`: its own `smoke`, or for a generated service with none, its health and readiness
   * probes (gen's facts, else `WORKER_SERVICE_PROBES`) on each of its Custom Domains in the target's environment.
   */
  private smokesOf(target: DeployTarget, key: string, member: Member): readonly Smoke[] {
    // The gateway proves its own version at its aggregated liveness probe on its API host.
    if (member.gateway === true)
      return this.customDomainsOf(target, key).map((domain) => ({
        url: `https://${domain}${WORKER_SERVICE_PROBES.health}`,
      }));
    if (member.smoke.length > 0 || member.service === undefined) return member.smoke;
    const probes =
      this.facts.get(key)?.probes ?? this.factsOnDisk(member)?.probes ?? WORKER_SERVICE_PROBES;
    const own = this.customDomainsOf(target, key);
    // A private service is smoked through the gateway under its mount (STA-3827): `/billing/healthz` on the API host.
    // At the root mount, `/healthz` is the gateway's aggregate, so such a service lists its own smoke.
    const mount = gatewayRoutesOf(CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.parse(target.settings)).find(
      (route) => route.member === key,
    )?.mount;
    const bases =
      own.length > 0
        ? own.map((domain) => `https://${domain}`)
        : mount === undefined || mount === "/"
          ? []
          : this.customDomainsOf(target, WORKER_GATEWAY.key).map(
              (domain) => `https://${domain}${mount}`,
            );
    return bases.flatMap((base) =>
      [probes.health, probes.ready].map((path) => ({ url: `${base}${path}` })),
    );
  }

  /**
   * The facts gen wrote under `member` (`WORKER_SERVICE_FILES.facts`), or `undefined` when none were written.
   *
   * @throws RunwayInvalidError when the file is not facts in the agreed shape (strict and versioned).
   */
  private factsOnDisk(member: Member): WorkerBuildFacts | undefined {
    const path = join(this.root, member.path, WORKER_SERVICE_FILES.facts);
    if (!existsSync(path)) return undefined;
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
    } catch {
      throw new RunwayInvalidError(path, [
        { path: "", message: "Expected JSON written by stackra gen" },
      ]);
    }
    return this.checkFacts(path, parsed);
  }

  /** `value` checked with `WORKER_BUILD_FACTS_SCHEMA`, refused with every issue under `source`. */
  private checkFacts(source: string, value: unknown): WorkerBuildFacts {
    const result = WORKER_BUILD_FACTS_SCHEMA.safeParse(value);
    if (!result.success)
      throw new RunwayInvalidError(
        source,
        result.error.issues.map((issue) => ({
          path: issue.path.map(String).join("."),
          message: issue.message,
        })),
      );
    return result.data;
  }

  /**
   * The facts of generated service `member`: gen's export through `exportWorker` when injected, else the facts an
   * earlier `stackra runway workers:export` step wrote.
   *
   * @throws RunwayUnresolvedError when there is no exporter and no facts on disk.
   * @throws RunwayInvalidError when the facts are not in the agreed shape.
   */
  private async exportFacts(
    target: DeployTarget,
    key: string,
    member: Member,
  ): Promise<WorkerBuildFacts> {
    if (this.exportWorker !== undefined)
      return this.checkFacts(
        join(member.path, WORKER_SERVICE_FILES.facts),
        await this.exportWorker(this.root, member.path),
      );
    const facts = this.factsOnDisk(member);
    if (facts === undefined)
      throw new RunwayUnresolvedError(
        `${key} has no Workers build: run \`stackra runway workers:export --env ${target.environment} --member ${key}\` first`,
      );
    return facts;
  }

  /**
   * Applies generated service `member`'s Postgres migrations over the direct database URL (`service.migrationsUrl`,
   * given to the migrator as `DATABASE_DIRECT_URL` for this one command), before any version is uploaded.
   */
  private async migrate(
    target: DeployTarget,
    key: string,
    member: Member,
    service: NonNullable<Member["service"]>,
  ): Promise<void> {
    const step = workerServiceSteps(target, key, member.path, service).find((planned) =>
      planned.args.includes("migrate"),
    );
    if (step === undefined) return;
    this.say(
      key,
      `apply the Postgres migrations (stackra db migrate over ${service.migrationsUrl})`,
    );
    await this.exec(step.command, step.args, join(this.root, step.cwd ?? ""), {
      [DIRECT_DATABASE_URL_VARIABLE]: this.env[service.migrationsUrl] ?? "",
    });
    this.say(key, "migrations applied");
  }

  /**
   * The live Durable Object state of Worker `worker`, read with the read-only token (else the deploy token): its last
   * migration tag and the classes bound to it. `undefined` for a Worker that was never deployed; `null` when it cannot
   * be read (no account id or token), which the caller treats as unknown.
   */
  private async liveDurableObjects(worker: string): Promise<LiveDurableObjects | undefined | null> {
    const account = this.env["CLOUDFLARE_ACCOUNT_ID"] ?? "";
    const token = this.env["CLOUDFLARE_API_TOKEN_READ"] || this.env["CLOUDFLARE_API_TOKEN"] || "";
    if (worker === "" || !ACCOUNT.test(account) || token === "") return null;
    const scripts: unknown = await this.read(`/accounts/${account}/workers/scripts`, token);
    const script = Array.isArray(scripts)
      ? (scripts as unknown[]).find((row) => isRecord(row) && row["id"] === worker)
      : undefined;
    if (!isRecord(script)) return undefined;
    const classes: string[] = [];
    for (let page = 1; ; page += 1) {
      const rows: unknown = await this.read(
        `/accounts/${account}/workers/durable_objects/namespaces?per_page=${NAMESPACES_PAGE}&page=${page}`,
        token,
      );
      if (!Array.isArray(rows)) break;
      for (const row of rows as unknown[])
        if (isRecord(row) && row["script"] === worker && typeof row["class"] === "string")
          classes.push(row["class"]);
      if (rows.length < NAMESPACES_PAGE) break;
    }
    const tag = script["migration_tag"];
    return { tag: typeof tag === "string" && tag !== "" ? tag : undefined, classes };
  }

  /** `config` with each quoted placeholder id swapped for its real id. */
  private withIds(key: string, member: Member, config: string): string {
    let swapped = config;
    for (const [name, placeholder] of Object.entries(member.ids)) {
      if (!swapped.includes(`"${placeholder}"`))
        throw new RunwayInvalidError("runway.yaml", [
          {
            path: `${SETTINGS_PATH}.members.${key}.ids.${name}`,
            message: `${member.path}/wrangler.jsonc has no "${placeholder}"`,
          },
        ]);
      swapped = swapped.replaceAll(`"${placeholder}"`, `"${this.env[name] ?? ""}"`);
    }
    return swapped;
  }

  /**
   * Refuses, before anything is planned or shipped, a runway that breaks the gateway rule (STA-3827,
   * `checkWorkersGateway`): a private service with a public hostname, `public: true` with no reason, a bad route.
   * Rollback, current and verify never call it, so a runway written before the gateway can still be rolled back.
   */
  private checkGateway(target: DeployTarget): void {
    const issues = checkWorkersGateway(target.settings);
    if (issues.length > 0) throw new RunwayInvalidError("runway.yaml", issues);
  }

  /**
   * The operational settings member `key` deploys with in the target's environment (`workerSettingsOf`). A private
   * member (`isPrivateWorkerMember`, STA-3827) is rendered with `workers.dev` and Preview URLs off whatever the
   * layers say (`checkWorkersGateway` has refused an explicit `true` already), so it keeps no public hostname: wrangler
   * turns both on for a Worker whose config leaves them unset.
   */
  private settingsOf(
    target: DeployTarget,
    key: string,
    settings = CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.parse(target.settings),
  ): WorkerSettings {
    if (key === WORKER_GATEWAY.key && settings.members[key] === undefined)
      // The gateway's layers are the target's own (base, defaults), then its block, then its environment's entry.
      return workerSettingsOf(
        {
          ...settings,
          members: {
            [key]: settings.gateway as Parameters<typeof workerSettingsOf>[0]["members"][string],
          },
        },
        key,
        target.environment,
      );
    const merged = workerSettingsOf(settings, key, target.environment);
    const member = settings.members[key];
    return member !== undefined && isPrivateWorkerMember(member)
      ? { ...merged, workersDev: false, previewUrls: false }
      : merged;
  }

  /** `config` with the member's operational settings for the target's environment added (comments are dropped). */
  private render(target: DeployTarget, key: string, config: string): string {
    // shortcut: a trailing comma inside a string next to a closer is read as a trailing comma; none exists in a member config.
    const json = config
      .replaceAll(JSONC_TOKEN, (_, text?: string) => text ?? "")
      .replaceAll(/,(\s*[}\]])/g, "$1");
    const settings = CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.parse(target.settings);
    return JSON.stringify(
      renderWranglerConfig(
        JSON.parse(json) as Record<string, unknown>,
        this.settingsOf(target, key, settings),
      ),
      null,
      2,
    );
  }

  /**
   * The commit of the newest deployment whose message is one, from `wrangler deployments list --json`. A rollback
   * after a failed step (`<sha> (rolled back to <id>)`) ends that attempt: its deployments back to the attempt's 0%
   * stage are skipped, so the failed commit's own 100% step never names what serves.
   */
  private latestSha(output: string): string | null {
    let deployments: unknown;
    try {
      deployments = JSON.parse(output.slice(output.indexOf("[")));
    } catch {
      return null;
    }
    if (!Array.isArray(deployments)) return null;
    const messages = (
      deployments as { created_on?: string; annotations?: Record<string, string> }[]
    )
      .toSorted((a, b) => (b.created_on ?? "").localeCompare(a.created_on ?? ""))
      .map((deployment) => deployment.annotations?.["workers/message"] ?? "");
    let failed: string | undefined;
    for (const message of messages) {
      if (failed !== undefined) {
        // Inside a failed attempt, newest first: its 0% stage is its first deployment.
        if (message === STAGED(failed)) failed = undefined;
        continue;
      }
      if (SHA.test(message)) return message;
      failed = ROLLED_BACK_FROM.exec(message)?.[1];
    }
    return null;
  }
}

/** An error's message, or the value as text. */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
