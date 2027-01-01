/**
 * Stackra file contract:
 * Purpose: `StaticSiteProviderDriver`, the `static-site` driver of the `RunwayProvider` port: builds prerendered or
 *          static exports (Fumadocs/React Router prerender output, Vite `dist/`, or any static folder), generates a
 *          Cloudflare Workers static-assets `wrangler.jsonc` via `renderStaticSiteWranglerConfig` (or deploys to
 *          Cloudflare Pages when `provider: "cloudflare-pages"`), and uploads through `wrangler`.
 * Boundary: runs build/check commands and `wrangler` only, through the given `CommandRunner`; writes only the
 *           gitignored `.stackra/static-site/wrangler.jsonc` under each site's folder during `apply`. Never reads or
 *           writes secret values.
 * Runtime: node
 * Governing contract: ADR 0284 (Cloudflare static-assets Worker); ADR 0352 (decision 3: providers); ADR 0514;
 *                     ADR 0294 R3 and ADR 0305 rule 3 (the `Driver(Port)` base).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { Driver } from "@stackra/container";
import { HealthStatus } from "@stackra/contracts";
import type { HealthReport } from "@stackra/contracts";

import { STATIC_SITE_SETTINGS_SCHEMA } from "#core/constants/static-site-settings-schema.constant";
import { STATIC_SITE_WRANGLER_PATH } from "#core/constants/static-site-wrangler-path.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { renderStaticSiteWranglerConfig } from "#core/functions/render-static-site-wrangler.function";
import { RunwayProvider } from "#core/ports/runway-provider.port";
import type { DeployRecord } from "#core/types/deploy-record.type";
import type { DeployStep } from "#core/types/deploy-step.type";
import type { DeployTarget } from "#core/types/deploy-target.type";
import type { StaticSiteMemberSettings } from "#core/types/static-site-member-settings.type";
import { runProgram } from "#node/functions/run-program.function";
import type { CommandRunner } from "#node/types/command-runner.type";

/** Resolved site ready for planning or deployment. */
interface ResolvedStaticSite {
  readonly key: string;
  readonly name: string;
  readonly path: string;
  readonly outputDir: string;
  readonly provider: "cloudflare-workers" | "cloudflare-pages";
  readonly settings: StaticSiteMemberSettings;
}

/** Splits a simple command string into argv, or wraps shell expressions in `sh -c`. */
function parseCommand(command: string, cwd: string): DeployStep {
  const trimmed = command.trim();
  if (/[|&;<>()$`"'\\]/.test(trimmed)) return { command: "sh", args: ["-c", trimmed], cwd };
  const [program, ...args] = trimmed.split(/\s+/);
  return { command: program ?? trimmed, args, cwd };
}

/** Extracts the latest commit SHA from `wrangler deployments list --json` output. */
function parseWorkersDeploymentSha(stdout: string): string | null {
  try {
    const parsed = JSON.parse(stdout) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : typeof parsed === "object" && parsed !== null && "items" in parsed
        ? (parsed as { items?: unknown }).items
        : undefined;
    if (!Array.isArray(list) || list.length === 0) return null;
    const latest = list.at(-1) as Record<string, unknown> | undefined;
    const annotations = latest?.["annotations"] as Record<string, unknown> | undefined;
    const message = annotations?.["workers/message"] ?? latest?.["message"];
    return typeof message === "string" && message.trim().length > 0 ? message.trim() : null;
  } catch {
    return null;
  }
}

/** Extracts the latest commit SHA from `wrangler pages deployment list --json` output. */
function parsePagesDeploymentSha(stdout: string): string | null {
  try {
    const parsed = JSON.parse(stdout) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const latest = parsed[0] as Record<string, unknown> | undefined;
    const meta = latest?.["deployment_trigger"] as
      | { metadata?: { commit_hash?: unknown } }
      | undefined;
    const hash = meta?.metadata?.commit_hash ?? latest?.["commit_hash"];
    return typeof hash === "string" && hash.trim().length > 0 ? hash.trim() : null;
  } catch {
    return null;
  }
}

/**
 * Builds and deploys static sites to Cloudflare Workers static assets (default) or Cloudflare Pages.
 *
 * @example
 * const driver = new StaticSiteProviderDriver();
 * driver.plan(target, sha); // build, checks, wrangler deploy --config .stackra/static-site/wrangler.jsonc
 */
export class StaticSiteProviderDriver extends Driver(RunwayProvider) {
  /** The runway destination this provider serves. */
  override readonly destination = "static-site";

  /** The command runner, `runProgram`; a test or dry run replaces it. */
  run: CommandRunner = runProgram;

  /** Repository root used when writing generated wrangler configs; tests override it to a temp directory. */
  rootDir: string = process.cwd();

  /** Build, check, and deploy each configured static site. */
  override plan(target: DeployTarget, sha: string): readonly DeployStep[] {
    const sites = this.resolveSites(target);
    const steps: DeployStep[] = [];
    for (const site of sites) {
      if (site.settings.build !== undefined)
        steps.push(parseCommand(site.settings.build, site.path));
      for (const check of site.settings.checks ?? []) steps.push(parseCommand(check, site.path));
      if (site.provider === "cloudflare-pages") {
        steps.push({
          command: "pnpm",
          args: [
            "exec",
            "wrangler",
            "pages",
            "deploy",
            site.outputDir,
            "--project-name",
            site.name,
            "--commit-hash",
            sha,
          ],
          cwd: site.path,
        });
      } else {
        steps.push({
          command: "pnpm",
          args: [
            "exec",
            "wrangler",
            "deploy",
            "--config",
            STATIC_SITE_WRANGLER_PATH,
            "--message",
            sha,
          ],
          cwd: site.path,
        });
      }
    }
    return steps;
  }

  /** Checks out verification, writes generated wrangler configs, and runs the deploy plan. */
  override async apply(target: DeployTarget, sha: string): Promise<DeployRecord> {
    const head = (await this.run("git", ["rev-parse", "HEAD"], {})).trim();
    if (head !== sha)
      throw new RunwayUnresolvedError(
        `the static site is built from the checked-out tree: check out ${sha} (now ${head})`,
      );
    const sites = this.resolveSites(target);
    for (const site of sites) {
      if (site.provider !== "cloudflare-workers") continue;
      const config = renderStaticSiteWranglerConfig(site.settings, {
        defaultName: site.name,
        defaultOutputDir: site.outputDir,
        directoryPrefix: "../..",
      });
      const file = join(this.rootDir, site.path, STATIC_SITE_WRANGLER_PATH);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(
        file,
        [
          "// Generated by @stackra/runway StaticSiteProviderDriver from runway.yaml.",
          "// Do not edit; re-run deploy to regenerate.",
          JSON.stringify(config, null, 2),
          "",
        ].join("\n"),
      );
    }
    for (const step of this.plan(target, sha))
      await this.run(step.command, step.args, { cwd: step.cwd });
    return { target: target.id, sha, reference: sites.map((s) => s.name).join(",") };
  }

  /** Up when the deployed static site carries `record.sha`. */
  override async verify(target: DeployTarget, record: DeployRecord): Promise<HealthReport> {
    const current = await this.current(target);
    return current === record.sha
      ? { status: HealthStatus.Up }
      : {
          status: HealthStatus.Down,
          detail: `${target.id} carries ${current ?? "nothing"}, not ${record.sha}`,
        };
  }

  /** Refuses: static-site deploys are rebuilt from source, never rewound in place. */
  override rollback(target: DeployTarget, to: DeployRecord): Promise<DeployRecord> {
    return Promise.reject(
      new RunwayUnresolvedError(
        `${target.id} keeps no static rollback pointer: promote ${to.sha} to rebuild and deploy it again`,
      ),
    );
  }

  /** The release commit the primary static site currently serves, or `null` when none is deployed. */
  override async current(target: DeployTarget): Promise<string | null> {
    const sites = this.resolveSites(target);
    const primary = sites[0];
    if (primary === undefined) return null;
    try {
      if (primary.provider === "cloudflare-pages") {
        const out = await this.run(
          "pnpm",
          [
            "exec",
            "wrangler",
            "pages",
            "deployment",
            "list",
            "--project-name",
            primary.name,
            "--json",
          ],
          { cwd: primary.path },
        );
        return parsePagesDeploymentSha(out);
      }
      const out = await this.run(
        "pnpm",
        ["exec", "wrangler", "deployments", "list", "--name", primary.name, "--json"],
        { cwd: primary.path },
      );
      return parseWorkersDeploymentSha(out);
    } catch {
      return null;
    }
  }

  /** Parses and normalizes `target.settings` into one or more resolved static sites. */
  private resolveSites(target: DeployTarget): ResolvedStaticSite[] {
    const parsed = STATIC_SITE_SETTINGS_SCHEMA.safeParse(target.settings);
    if (!parsed.success)
      throw new RunwayInvalidError(
        "runway.yaml",
        parsed.error.issues.map((issue) => ({
          path: ["targets", "static-site", ...issue.path.map(String)].join("."),
          message: issue.message,
        })),
      );
    const settings = parsed.data;
    const memberEntries = Object.entries(settings.members ?? {});
    if (memberEntries.length > 0) {
      return memberEntries.map(([key, member]) => {
        const merged: StaticSiteMemberSettings = {
          compatibilityDate: settings.compatibilityDate,
          notFound: settings.notFound,
          htmlHandling: settings.htmlHandling,
          provider: settings.provider,
          workersDev: settings.workersDev,
          previewUrls: settings.previewUrls,
          deployOn: settings.deployOn,
          ...member,
        };
        if (merged.outputDir === undefined)
          throw new RunwayInvalidError("runway.yaml", [
            {
              path: `targets.static-site.members.${key}.outputDir`,
              message: "Set outputDir for the static site's built assets",
            },
          ]);
        return {
          key,
          name: merged.name ?? key,
          path: merged.path ?? ".",
          outputDir: merged.outputDir,
          provider: merged.provider ?? "cloudflare-workers",
          settings: merged,
        };
      });
    }
    if (settings.outputDir === undefined)
      throw new RunwayInvalidError("runway.yaml", [
        {
          path: "targets.static-site.outputDir",
          message: "Set outputDir (or declare members) for targets.static-site",
        },
      ]);
    return [
      {
        key: target.kind,
        name: settings.name ?? target.kind,
        path: settings.path ?? ".",
        outputDir: settings.outputDir,
        provider: settings.provider ?? "cloudflare-workers",
        settings,
      },
    ];
  }
}
