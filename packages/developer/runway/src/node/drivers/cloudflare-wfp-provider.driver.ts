/**
 * Stackra file contract:
 * Purpose: `CloudflareWfpProviderDriver`, the `cloudflare-wfp` driver of the `RunwayProvider` port (ADR 0542 amendment
 *          of 2026-12-08, STA-3622): it ships a whole Stackra app as ONE user Worker into a Cloudflare Workers for
 *          Platforms dispatch namespace. Apply, from a checkout of the release commit: gen exports every bundled
 *          service's Workers build (`exportWorker`, injected by the CLI, else the facts an earlier
 *          `stackra gen` wrote in each service folder); Runway merges the facts (`mergeWorkerBuildFacts`), checks every id,
 *          secret and binding before anything is built (`renderWfpMetadata`, `wfpSecretNamesOf`), writes the bundle
 *          entry (`renderWorkerBundleEntry`), the facts and an id-free build config under the host service's
 *          `.stackra/bundle/`, bundles with `wrangler deploy --dry-run --outdir` (no upload, no login), reads the
 *          modules, hashes the bundle and, unless the live script already carries the same bundle hash, uploads it in
 *          one multipart request with its secrets as `secret_text` bindings; an unchanged bundle only rewrites its
 *          secrets and tags, so a repeat apply is a no-op upload. The script is named by the settings' template and
 *          tagged `tenant-<id>`, `app-<id>`, `env-<environment>`, `sha-<commit>` and `bundle-<hash>` (plus the settings'
 *          own). With `migrate`, each service's Postgres migrations run over the direct URL before the upload. With
 *          `dryRun`, everything up to the upload runs and the upload, secrets and tags are only printed. Verify reads
 *          the script's commit tag back (and the settings' verify URL through the host's router, when set); current
 *          answers the commit tag; rollback re-applies the earlier commit from its checkout; `remove` deletes the
 *          script; `bundle` builds the one-Worker bundle and stops, with no account (for a host that uploads it).
 *          Apply and remove first refuse a live script whose `app-`, `env-` or `tenant-` tag names another owner
 *          (`wfpOwnerIssuesOf`): one namespace holds every tenant, so a name collision never replaces or deletes
 *          another tenant's Worker.
 * Boundary: runs `pnpm` (gen's export through `exportWorker`, wrangler's dry-run bundle and `stackra db migrate`)
 *           through the given `CommandRunner`; talks to Cloudflare only through the `WorkersForPlatforms` port, built
 *           by `api` from the account id and the token read from the job's environment by the names the settings give
 *           (the token by its vault NAME, ADR 0173). A secret value goes only into the upload's metadata or the secret
 *           call: never an argument, a file or a log line, and every line printed is masked. No Cron Trigger and no
 *           queue consumer is uploaded: the crons run from the bundle's tick route, and a consumed queue is refused
 *           unless the settings say the host attaches consumers. Agents and tests never apply against a real account
 *           (ADR 0352 decision 6): tests use the memory driver.
 * Runtime: node
 * Governing contract: ADR 0352 (decisions 1, 3 and 6); ADR 0542 (decisions 2 to 4 and 8, amendment of 2026-12-08);
 *                     ADR 0173; ADR 0091.
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: the call is timed by `providerFetch`).
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

import { Driver } from "@stackra/container";
import { HealthStatus } from "@stackra/contracts";
import type { HealthReport } from "@stackra/contracts";

import { CLOUDFLARE_WFP_SETTINGS_SCHEMA } from "#core/constants/cloudflare-wfp-settings-schema.constant";
import { DIRECT_DATABASE_URL_VARIABLE } from "#core/constants/direct-database-url-variable.constant";
import { WFP_TAGS } from "#core/constants/wfp-tags.constant";
import { WORKER_BUILD_FACTS_SCHEMA } from "#core/constants/worker-build-facts-schema.constant";
import { WORKER_BUNDLE_FILES } from "#core/constants/worker-bundle-files.constant";
import { WORKER_SERVICE_FILES } from "#core/constants/worker-service-files.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { maskSecrets } from "#core/functions/mask-secrets.function";
import { mergeWorkerBuildFacts } from "#core/functions/merge-worker-build-facts.function";
import { renderWfpMetadata } from "#core/functions/render-wfp-metadata.function";
import { renderWorkerBundleEntry } from "#core/functions/render-worker-bundle-entry.function";
import { wfpOwnerIssuesOf } from "#core/functions/wfp-owner-issues-of.function";
import { wfpScriptIdsOf } from "#core/functions/wfp-script-ids-of.function";
import { wfpSecretNamesOf } from "#core/functions/wfp-secret-names-of.function";
import type { WorkersForPlatforms } from "#core/ports/workers-for-platforms.port";
import { RunwayProvider } from "#core/ports/runway-provider.port";
import type { CloudflareWfpSettings } from "#core/types/cloudflare-wfp-settings.type";
import type { DeployRecord } from "#core/types/deploy-record.type";
import type { DeployStep } from "#core/types/deploy-step.type";
import type { DeployTarget } from "#core/types/deploy-target.type";
import type { WfpModule } from "#core/types/wfp-module.type";
import type { WfpScript } from "#core/types/wfp-script.type";
import type { WfpScriptIds } from "#core/types/wfp-script-ids.type";
import type { WfpScriptMetadata } from "#core/types/wfp-script-metadata.type";
import type { WfpBundleSummary } from "#core/types/wfp-bundle-summary.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";
import type { WorkerBundleFacts } from "#core/types/worker-bundle-facts.type";
import type { WorkerBundleInput } from "#core/types/worker-bundle-input.type";
import type { WorkerExporter } from "#core/types/worker-exporter.type";
import { CloudflareWorkersForPlatformsDriver } from "#node/drivers/cloudflare-workers-for-platforms.driver";
import { providerFetch } from "#node/functions/provider-fetch.function";
import { runProgram } from "#node/functions/run-program.function";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { SmokeAnswer } from "#node/types/smoke-answer.type";

/** Where the settings live in runway.yaml. */
const SETTINGS_PATH = "targets.cloudflare-wfp";

/** A full commit SHA. */
const SHA = /^[0-9a-f]{40}$/;

/** The media type of each module kind wrangler writes; anything else in the output folder is not uploaded. */
const MODULE_TYPES: Readonly<Record<string, string>> = {
  ".js": "application/javascript+module",
  ".mjs": "application/javascript+module",
  ".wasm": "application/wasm",
  ".txt": "text/plain",
  ".html": "text/plain",
  ".bin": "application/octet-stream",
};

/** The main module names wrangler gives the bundle of `worker.ts`, most likely first. */
const MAIN_MODULES = ["worker.js", "index.js"] as const;

/** How many hex characters of the bundle hash the tag carries. */
const HASH_LENGTH = 16;

/** What one bundle build produced. */
interface Built {
  readonly modules: readonly WfpModule[];
  readonly main: string;
}

/** The text of `error`. */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Ships an app's services as one Workers for Platforms user Worker.
 *
 * @example
 * const wfp = Object.assign(new CloudflareWfpProviderDriver(), { root: process.cwd(), exportWorker });
 * await wfp.apply(target, sha); // { target, sha, reference: "agentic-apps/shop-42-production" }
 */
export class CloudflareWfpProviderDriver extends Driver(RunwayProvider) {
  /** The runway destination this provider serves. */
  override readonly destination = "cloudflare-wfp";

  /** The command runner, `runProgram`; a test replaces it. */
  run: CommandRunner = runProgram;

  /** The environment ids, tokens and secrets are read from by name; a test replaces it. */
  env: Readonly<Record<string, string | undefined>> = process.env;

  /** The repository root the member paths are relative to. */
  root = ".";

  /** Build, check and print what would be uploaded, but upload, tag and write nothing at Cloudflare. */
  dryRun = false;

  /** gen's Workers exporter (ADR 0542), injected by the CLI because Runway never imports gen. */
  exportWorker?: WorkerExporter;

  /** Builds the API port from the account id and the token; a test hands back the memory driver. */
  api: (account: string, token: string) => WorkersForPlatforms = (account, token) =>
    CloudflareWorkersForPlatformsDriver.connect(account, token);

  /** The verify request, bounded by `RunwayConfig.providerTimeout` (30 s) through `providerFetch`; a test replaces it. */
  fetch: (url: string) => Promise<SmokeAnswer> = (url) =>
    providerFetch("runway.cloudflare_wfp_smoke")(url, { redirect: "manual" });

  /** Where the phase lines go, every secret masked; standard error by default. A test replaces it. */
  log: (line: string) => void = (line) => {
    process.stderr.write(`${line}\n`);
  };

  /** The secret values of the deploy under way, masked in every line. */
  private readonly secretValues = new Set<string>();

  /**
   * The steps of a deploy: gen in each service folder (its Workers build), its migrations when `migrate`, bundle, then the
   * API calls. Unset `$NAME` ids show as `$NAME`; nothing runs.
   */
  override plan(target: DeployTarget, sha: string): readonly DeployStep[] {
    const settings = this.settingsOf(target);
    const ids = wfpScriptIdsOf(settings, this.env, target.environment, true);
    const members = this.membersOf(settings);
    const host = this.hostOf(settings);
    const path = `/accounts/$${settings.account}/workers/dispatch/namespaces/${settings.namespace}/scripts/${ids.script}`;
    return [
      // gen writes each service's Workers entry and facts (what the CLI's exporter runs), in the service's folder.
      ...members.map(([, member]) => ({
        command: "pnpm",
        args: ["exec", "stackra", "gen"],
        cwd: member.path,
      })),
      ...(settings.migrate
        ? members.map(([, member]) => ({
            command: "pnpm",
            args: ["exec", "stackra", "db", "migrate", "--env", target.environment],
            cwd: member.path,
            env: { [DIRECT_DATABASE_URL_VARIABLE]: `$${settings.service.migrationsUrl}` },
          }))
        : []),
      {
        command: "pnpm",
        args: [
          "exec",
          "wrangler",
          "deploy",
          "--dry-run",
          "--outdir",
          WORKER_BUNDLE_FILES.out,
          "--config",
          WORKER_BUNDLE_FILES.config,
        ],
        cwd: host,
      },
      // The API calls, as the plan prints them (the token is `settings.token`, read by name when apply runs).
      { command: "cloudflare-api", args: ["GET", path] },
      { command: "cloudflare-api", args: ["PUT", path, "--tag", `${WFP_TAGS.sha}${sha}`] },
    ];
  }

  /**
   * Bundles the checked-out commit, which must be `sha`, and uploads it unless the live script carries the same
   * bundle; every id, secret and binding is checked before the bundle is built.
   */
  override async apply(target: DeployTarget, sha: string): Promise<DeployRecord> {
    if (!SHA.test(sha)) throw new RunwayUnresolvedError(`${sha} is not a full commit SHA`);
    const head = (await this.run("git", ["rev-parse", "HEAD"], { cwd: this.root })).trim();
    if (head !== sha)
      throw new RunwayUnresolvedError(
        `the bundle is built from the checked-out tree: check out ${sha} (now ${head})`,
      );
    const settings = this.settingsOf(target);
    const ids = wfpScriptIdsOf(settings, this.env, target.environment);
    // gen's facts of every service, then one merge: a conflict fails with nothing built or uploaded.
    const bundle = await this.mergeMembers(target, settings, ids.app);

    // The secrets and the API token, by name, before anything is built.
    const secrets = this.secretsOf(bundle, settings);
    const api = this.connect(settings);
    const live = await api.script(settings.namespace, ids.script);
    // The script the name points at must be this app's, environment's and tenant's own: one namespace holds every
    // tenant, and dash-joined ids can render one name for two apps, so another owner's Worker is never replaced.
    this.refuseForeign(live, ids, target.environment);
    // A first check with placeholders: every id and binding problem is reported before the bundle is built.
    renderWfpMetadata(bundle, settings, this.env, {
      environment: target.environment,
      mainModule: MAIN_MODULES[0],
      tags: [],
      live,
    });

    if (settings.migrate) await this.migrate(target, settings, bundle);

    const built = await this.build(settings, bundle, ids.script);
    const hash = this.hashOf(built, settings, bundle, target.environment);
    const tags = this.tagsOf(settings, ids, target.environment, sha, hash);
    const metadata = renderWfpMetadata(bundle, settings, this.env, {
      environment: target.environment,
      mainModule: built.main,
      tags,
      live,
    });
    const reference = `${settings.namespace}/${ids.script}`;
    const unchanged = live?.tags.includes(`${WFP_TAGS.bundle}${hash}`) === true;

    if (this.dryRun) {
      this.say(
        // Names and kinds only: a plain-text var's value is not a secret, but the line stays a list of names.
        `dry run: would ${unchanged ? "keep" : "upload"} ${reference} (${built.modules.length} modules, main ${built.main}; bindings ${metadata.bindings.map((binding) => `${binding.name} (${binding.type})`).join(", ")}; secrets ${Object.keys(secrets).join(", ") || "none"}; tags ${tags.join(", ")})`,
      );
      return { target: target.id, sha, reference: `${reference} (dry run)` };
    }

    if (unchanged) {
      // The same code and bindings: only the secrets (which the hash never covers) and the commit tag are written.
      this.say(`${reference}: bundle ${hash} is live, upload skipped; secrets and tags rewritten`);
      for (const [binding, text] of Object.entries(secrets))
        await api.secret(settings.namespace, ids.script, { name: binding, text });
      await api.tag(settings.namespace, ids.script, tags);
      return { target: target.id, sha, reference };
    }

    this.say(`${reference}: upload bundle ${hash} (${built.modules.length} modules)`);
    const withSecrets: WfpScriptMetadata = {
      ...metadata,
      bindings: [
        ...metadata.bindings,
        ...Object.entries(secrets).map(([name, text]) => ({
          type: "secret_text" as const,
          name,
          text,
        })),
      ],
    };
    try {
      await api.upload(settings.namespace, ids.script, {
        metadata: withSecrets,
        modules: built.modules,
      });
    } catch (error) {
      throw new RunwayUnresolvedError(this.mask(errorText(error)));
    }
    this.say(`${reference}: uploaded`);
    return { target: target.id, sha, reference };
  }

  /**
   * Builds the app's one-Worker bundle from the checked-out tree and stops there (plan item S12): gen's export of every
   * service, the merge, the entry, the facts and the id-free build config under the host's `.stackra/bundle/`, and
   * wrangler's dry-run bundle in its `dist/`. It needs no account, no token and no secret, reads no live script and
   * sends nothing to Cloudflare, so a host that uploads user Workers itself (Tanel's publish) builds with it and reads
   * the folder: the facts name every binding, queue, cron, Durable Object class and secret the upload must carry.
   *
   * @throws RunwayInvalidError when the settings are malformed or two services conflict (`mergeWorkerBuildFacts`).
   * @throws RunwayUnresolvedError when a service has no Workers build or wrangler writes no main module.
   */
  async bundle(target: DeployTarget): Promise<WfpBundleSummary> {
    const settings = this.settingsOf(target);
    // Unset `$NAME` ids stay `$NAME`: nothing here is named at Cloudflare, so no id is needed.
    const ids = wfpScriptIdsOf(settings, this.env, target.environment, true);
    const app = ids.app.startsWith("$") ? this.hostKeyOf(settings) : ids.app;
    const bundle = await this.mergeMembers(target, settings, app);
    const name = ids.script.includes("$") ? `${app}-${target.environment}` : ids.script;
    const built = await this.build(settings, bundle, name);
    return {
      folder: `${this.hostOf(settings)}/${WORKER_BUNDLE_FILES.entry.split("/").slice(0, -1).join("/")}`,
      script: ids.script,
      main: built.main,
      modules: built.modules.map((module) => module.name),
      members: bundle.members.map((row) => row.member),
      secrets: Object.keys(wfpSecretNamesOf(bundle, settings)),
    };
  }

  /** Whether the script carries the record's commit, and the verify URL (when set) answers 2xx. */
  override async verify(target: DeployTarget, record: DeployRecord): Promise<HealthReport> {
    const settings = this.settingsOf(target);
    const ids = wfpScriptIdsOf(settings, this.env, target.environment);
    const live = await this.connect(settings).script(settings.namespace, ids.script);
    if (live === null)
      return {
        status: HealthStatus.Down,
        detail: `${settings.namespace}/${ids.script} is not deployed`,
      };
    if (!live.tags.includes(`${WFP_TAGS.sha}${record.sha}`))
      return {
        status: HealthStatus.Down,
        detail: `${settings.namespace}/${ids.script} does not carry ${record.sha}`,
      };
    const template = settings.verify.url;
    if (template === undefined) return { status: HealthStatus.Up };
    const url = template
      .replaceAll("{app}", ids.app)
      .replaceAll("{tenant}", ids.scope ?? "")
      .replaceAll("{environment}", target.environment);
    try {
      const answer = await this.fetch(url);
      return answer.ok
        ? { status: HealthStatus.Up }
        : { status: HealthStatus.Down, detail: `${url} answered ${answer.status}` };
    } catch (error) {
      return { status: HealthStatus.Down, detail: `${url}: ${this.mask(errorText(error))}` };
    }
  }

  /** Re-applies the earlier commit `to.sha`, which must be checked out (the bundle is built from the tree). */
  override async rollback(target: DeployTarget, to: DeployRecord): Promise<DeployRecord> {
    return this.apply(target, to.sha);
  }

  /** The commit the script's `sha-` tag names, or `null` when there is no script or no tag. */
  override async current(target: DeployTarget): Promise<string | null> {
    const settings = this.settingsOf(target);
    const ids = wfpScriptIdsOf(settings, this.env, target.environment);
    const live = await this.connect(settings).script(settings.namespace, ids.script);
    const tag = live?.tags.find((name) => name.startsWith(WFP_TAGS.sha));
    const sha = tag?.slice(WFP_TAGS.sha.length);
    return sha !== undefined && SHA.test(sha) ? sha : null;
  }

  /** Removes the app's script from the namespace; answers whether there was one. With `dryRun`, only prints. */
  async remove(target: DeployTarget): Promise<boolean> {
    const settings = this.settingsOf(target);
    const ids = wfpScriptIdsOf(settings, this.env, target.environment);
    const reference = `${settings.namespace}/${ids.script}`;
    if (this.dryRun) {
      this.say(`dry run: would remove ${reference}`);
      return false;
    }
    const api = this.connect(settings);
    // Only this app's, environment's and tenant's own script is removed (see `refuseForeign`).
    this.refuseForeign(await api.script(settings.namespace, ids.script), ids, target.environment);
    const removed = await api.remove(settings.namespace, ids.script);
    this.say(removed ? `${reference}: removed` : `${reference}: nothing to remove`);
    return removed;
  }

  /**
   * Refuses, before anything is built, uploaded, re-tagged or removed, a live script whose tags name another app,
   * environment or tenant (`wfpOwnerIssuesOf`).
   *
   * @throws RunwayInvalidError naming the live script and every owner tag that differs.
   */
  private refuseForeign(live: WfpScript | null, ids: WfpScriptIds, environment: string): void {
    const issues = wfpOwnerIssuesOf(live, ids, environment);
    if (issues.length > 0) throw new RunwayInvalidError("deploy environment", issues);
  }

  /** The parsed settings, every problem at its path. */
  private settingsOf(target: DeployTarget): CloudflareWfpSettings {
    const result = CLOUDFLARE_WFP_SETTINGS_SCHEMA.safeParse(target.settings);
    if (!result.success)
      throw new RunwayInvalidError(
        "runway.yaml",
        result.error.issues.map((issue) => ({
          path: [SETTINGS_PATH, ...issue.path.map(String)].join("."),
          message: issue.message,
        })),
      );
    return result.data;
  }

  /** The members, by key in code-point order: the bundle's order is stable whatever the file's order. */
  private membersOf(
    settings: CloudflareWfpSettings,
  ): [string, CloudflareWfpSettings["members"][string]][] {
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts the array Object.entries built here; toSorted is ES2023 and the base lib is ES2022
    return Object.entries(settings.members).sort(([left], [right]) => (left < right ? -1 : 1));
  }

  /** The host service's member key: the named member, else the first by key. */
  private hostKeyOf(settings: CloudflareWfpSettings): string {
    return settings.host ?? this.membersOf(settings)[0]?.[0] ?? "";
  }

  /** The host service's folder: the named member, else the first by key. */
  private hostOf(settings: CloudflareWfpSettings): string {
    const key = this.hostKeyOf(settings);
    const member = settings.members[key];
    if (member === undefined)
      throw new RunwayInvalidError("runway.yaml", [
        { path: `${SETTINGS_PATH}.host`, message: `${key} is not one of the bundled members` },
      ]);
    return member.path;
  }

  /** The API port for the account and the token the settings name; both must be set. */
  private connect(settings: CloudflareWfpSettings): WorkersForPlatforms {
    const account = this.env[settings.account] ?? "";
    const token = this.env[settings.token] ?? "";
    const missing = [
      ...(account === "" ? [settings.account] : []),
      ...(token === "" ? [settings.token] : []),
    ];
    if (missing.length > 0)
      throw new RunwayUnresolvedError(
        `Set ${missing.join(" and ")} in the deploy job's environment`,
      );
    this.secretValues.add(token);
    return this.api(account, token);
  }

  /** gen's facts of every bundled service, merged into the bundle `app`: one conflict report, nothing built. */
  private async mergeMembers(
    target: DeployTarget,
    settings: CloudflareWfpSettings,
    app: string,
  ): Promise<WorkerBundleFacts> {
    const inputs: WorkerBundleInput[] = [];
    for (const [key, member] of this.membersOf(settings)) {
      this.say(`${key}: export the Workers build (gen)`);
      inputs.push({
        member: key,
        folder: member.path,
        ...(member.mount === undefined ? {} : { mount: member.mount }),
        facts: await this.exportFacts(target, key, member.path),
      });
    }
    return mergeWorkerBuildFacts(app, inputs);
  }

  /** gen's facts of one member: exported now when the CLI injected gen, else read from an earlier export. */
  private async exportFacts(
    target: DeployTarget,
    key: string,
    path: string,
  ): Promise<WorkerBuildFacts> {
    if (this.exportWorker !== undefined) {
      const facts = WORKER_BUILD_FACTS_SCHEMA.safeParse(await this.exportWorker(this.root, path));
      if (!facts.success)
        throw new RunwayInvalidError(join(path, WORKER_SERVICE_FILES.facts), [
          {
            path: key,
            message: "gen's Workers facts are not in the agreed shape: regenerate with this Runway",
          },
        ]);
      return facts.data;
    }
    const file = join(this.root, path, WORKER_SERVICE_FILES.facts);
    if (!existsSync(file))
      throw new RunwayUnresolvedError(
        `${key} has no Workers build: run \`stackra gen\` in ${path} first (its environment ${target.environment} must send it to cloudflare-wfp)`,
      );
    const facts = WORKER_BUILD_FACTS_SCHEMA.safeParse(JSON.parse(readFileSync(file, "utf8")));
    if (!facts.success)
      throw new RunwayInvalidError(join(path, WORKER_SERVICE_FILES.facts), [
        { path: key, message: "the Workers facts are not in the agreed shape: export them again" },
      ]);
    return facts.data;
  }

  /** Every secret the upload binds, read by name; an unset one refuses the deploy, naming it, never a value. */
  private secretsOf(
    bundle: WorkerBundleFacts,
    settings: CloudflareWfpSettings,
  ): Readonly<Record<string, string>> {
    const names = wfpSecretNamesOf(bundle, settings);
    const values: Record<string, string> = {};
    const unset: string[] = [];
    for (const [binding, variable] of Object.entries(names)) {
      const value = this.env[variable] ?? "";
      if (value === "") unset.push(variable);
      else {
        values[binding] = value;
        this.secretValues.add(value);
      }
    }
    if (unset.length > 0)
      throw new RunwayInvalidError("deploy environment", [
        {
          path: SETTINGS_PATH,
          message: `the bundle reads ${unset.join(", ")}, which the deploy job's environment does not hold`,
        },
      ]);
    return values;
  }

  /** Runs each service's Postgres migrations over the direct URL, one command per service with a database. */
  private async migrate(
    target: DeployTarget,
    settings: CloudflareWfpSettings,
    bundle: WorkerBundleFacts,
  ): Promise<void> {
    const url = this.env[settings.service.migrationsUrl] ?? "";
    if (url === "")
      throw new RunwayUnresolvedError(
        `Set ${settings.service.migrationsUrl} in the deploy job's environment: the migrations need the direct database URL`,
      );
    this.secretValues.add(url);
    for (const row of bundle.members) {
      if (row.migrations === undefined) continue;
      this.say(
        `${row.member}: apply the Postgres migrations (stackra db migrate over ${settings.service.migrationsUrl})`,
      );
      try {
        await this.run("pnpm", ["exec", "stackra", "db", "migrate", "--env", target.environment], {
          cwd: join(this.root, row.folder),
          env: { [DIRECT_DATABASE_URL_VARIABLE]: url },
          onLine: (line) => this.log(this.mask(`  | ${line}`)),
        });
      } catch (error) {
        throw new RunwayUnresolvedError(this.mask(errorText(error)));
      }
    }
  }

  /** Writes the entry, the facts and the build config under the host, bundles with wrangler and reads the modules. */
  private async build(
    settings: CloudflareWfpSettings,
    bundle: WorkerBundleFacts,
    name: string,
  ): Promise<Built> {
    const host = this.hostOf(settings);
    const folder = join(this.root, host);
    const out = join(folder, WORKER_BUNDLE_FILES.out);
    await mkdir(join(folder, ".stackra", "bundle"), { recursive: true });
    await writeFile(
      join(folder, WORKER_BUNDLE_FILES.entry),
      renderWorkerBundleEntry(bundle, {
        host,
        internalDomain: settings.internalDomain,
        ...(bundle.crons.length === 0 ? {} : { tick: settings.tick }),
      }),
    );
    await writeFile(
      join(folder, WORKER_BUNDLE_FILES.facts),
      `${JSON.stringify(bundle, null, 2)}\n`,
    );
    // Build only: no binding and no id, so the dry run needs no login and the file holds nothing secret.
    await writeFile(
      join(folder, WORKER_BUNDLE_FILES.config),
      `${JSON.stringify(
        {
          name,
          main: "./worker.ts",
          compatibility_date: settings.compatibilityDate,
          compatibility_flags: bundle.compatibilityFlags,
        },
        null,
        2,
      )}\n`,
    );
    await rm(out, { recursive: true, force: true });
    this.say(
      `bundle ${bundle.members.map((row) => row.member).join(", ")} into one Worker (wrangler --dry-run)`,
    );
    try {
      await this.run(
        "pnpm",
        [
          "exec",
          "wrangler",
          "deploy",
          "--dry-run",
          "--outdir",
          WORKER_BUNDLE_FILES.out,
          "--config",
          WORKER_BUNDLE_FILES.config,
        ],
        { cwd: folder, onLine: (line) => this.log(this.mask(`  | ${line}`)) },
      );
    } catch (error) {
      throw new RunwayUnresolvedError(this.mask(errorText(error)));
    }
    const modules = await this.modulesIn(out);
    const names = modules.map((module) => module.name);
    // wrangler names the main module after the entry; else the only JavaScript module is it.
    const scripts = names.filter((file) => file.endsWith(".js") || file.endsWith(".mjs"));
    const main =
      MAIN_MODULES.find((file) => names.includes(file)) ??
      (scripts.length === 1 ? scripts[0] : undefined);
    if (main === undefined)
      throw new RunwayUnresolvedError(
        `wrangler wrote no main module to ${join(host, WORKER_BUNDLE_FILES.out)} (found ${names.join(", ") || "nothing"})`,
      );
    return { modules, main };
  }

  /** Every module file under `out`, by its path relative to `out`, in code-point order. */
  private async modulesIn(out: string): Promise<WfpModule[]> {
    if (!existsSync(out)) return [];
    const entries = await readdir(out, { recursive: true, withFileTypes: true });
    const modules: WfpModule[] = [];
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const extension = entry.name.slice(entry.name.lastIndexOf("."));
      const type = MODULE_TYPES[extension];
      if (type === undefined) continue;
      const file = join(entry.parentPath, entry.name);
      modules.push({
        name: relative(out, file).split(sep).join("/"),
        type,
        content: new Uint8Array(await readFile(file)),
      });
    }
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts the array built here; toSorted is ES2023 and the base lib is ES2022
    return modules.sort((left, right) => (left.name < right.name ? -1 : 1));
  }

  /**
   * The bundle hash: SHA-256 over the modules and every input of the metadata except the tags and the secrets, so the
   * same code with the same bindings hashes the same in every run.
   */
  private hashOf(
    built: Built,
    settings: CloudflareWfpSettings,
    bundle: WorkerBundleFacts,
    environment: string,
  ): string {
    const hash = createHash("sha256");
    const metadata = renderWfpMetadata(bundle, settings, this.env, {
      environment,
      mainModule: built.main,
      tags: [],
    });
    hash.update(JSON.stringify({ ...metadata, migrations: undefined }));
    hash.update(JSON.stringify(Object.keys(wfpSecretNamesOf(bundle, settings))));
    for (const module of built.modules) {
      hash.update(`\0${module.name}\0${module.type}\0`);
      hash.update(module.content);
    }
    return hash.digest("hex").slice(0, HASH_LENGTH);
  }

  /** The script's tags: the destination's five, then the settings' own. */
  private tagsOf(
    settings: CloudflareWfpSettings,
    ids: WfpScriptIds,
    environment: string,
    sha: string,
    hash: string,
  ): string[] {
    return [
      ...(ids.scope === undefined ? [] : [`${WFP_TAGS.tenant}${ids.scope}`]),
      `${WFP_TAGS.app}${ids.app}`,
      `${WFP_TAGS.environment}${environment}`,
      `${WFP_TAGS.sha}${sha}`,
      `${WFP_TAGS.bundle}${hash}`,
      ...settings.tags,
    ];
  }

  /** Prints one phase line, masked. */
  private say(text: string): void {
    this.log(this.mask(`runway: cloudflare-wfp: ${text}`));
  }

  /** `text` with every secret value of the deploy masked. */
  private mask(text: string): string {
    return maskSecrets(text, this.secretValues);
  }
}
