/**
 * Stackra file contract:
 * Purpose: `RunwayEasPreflightCommand`, `runway eas preflight <app> [--platform all|ios|android] [--action
 *          build|submit] [--profile production] [--eas-json eas.json] [--since HEAD~1]` (`runway eas:preflight`): the
 *          non-interactive EAS sequence check of one mobile app before `eas build` or `eas submit` (`easPreflight`,
 *          STA-3701). It reads the app's block of the root runway's `mobile`, its `eas.json`, and its capabilities at
 *          `--since` (the root runway at that commit, so a capability change since the last release is noted). It
 *          prints each finding with its fix and the Apple team variables Runway passes to eas, and exits 1 on an
 *          error finding, so the job never reaches a prompt.
 * Boundary: reads files and `git show` only; no login, no secret (the App Store Connect key is checked by where it is
 *           linked). A `--since` that does not resolve skips the capability note and says so.
 * Runtime: node
 * Governing contract: STA-3701; ADR 0482; ADR 0439.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { Argument, Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";
import { parse } from "yaml";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { appleTeamEnvOf } from "#core/functions/apple-team-env-of.function";
import { easPreflight } from "#core/functions/eas-preflight.function";
import { readRunways } from "#node/functions/read-runways.function";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { runProgram } from "#node/functions/run-program.function";
import type { CommandRunner } from "#node/types/command-runner.type";

/** The platforms and actions the check takes. */
const PLATFORMS = ["all", "ios", "android"] as const;
const ACTIONS = ["build", "submit"] as const;

/** Checks the non-interactive EAS sequence of one mobile app. */
export class RunwayEasPreflightCommand extends Command({
  name: "eas:preflight",
  bin: true,
  description:
    "Before eas build or eas submit: check the whole non-interactive EAS sequence of a mobile app (ascAppId, the App Store Connect API key, the Apple team variables, the first Android upload) and name each fix",
  examples: [
    "runway eas preflight staff --action submit --platform ios",
    "runway eas preflight staff --action build --since origin/main~1",
  ],
}) {
  /** The app key under the root runway's `mobile`. */
  @Argument({ description: "The mobile app key (mobile.<app> in runway.yaml)" })
  app!: string;

  /** The job's platform. */
  @Option({ description: "all, ios or android (default all)" })
  @Str
  platform?: string;

  /** The EAS command the job runs next. */
  @Option({ description: "build or submit (default build)" })
  @Str
  action?: string;

  /** The build or submit profile. */
  @Option({ description: "The eas.json profile (default production)" })
  @Str
  profile?: string;

  /** The app's eas.json, relative to the working folder. */
  @Option({ description: "The app's eas.json (default eas.json in the working folder)" })
  @Str
  easJson?: string;

  /** The commit of the last release, for the capability note. */
  @Option({
    description:
      "The commit of the last release; capabilities changed since then are noted (default HEAD~1)",
  })
  @Str
  since?: string;

  /** The command runner for `git show`; a test replaces it. */
  run: CommandRunner = runProgram;

  /**
   * Prints each finding and resolves with 1 on an error finding, else 0.
   *
   * @throws RunwayUnresolvedError for an unknown platform or action, or an app the root runway does not declare.
   */
  async handle(io: CommandIo): Promise<number> {
    const platform = this.platform ?? "all";
    const action = this.action ?? "build";
    if (!(PLATFORMS as readonly string[]).includes(platform))
      throw new RunwayUnresolvedError(`--platform takes ${PLATFORMS.join(", ")}`);
    if (!(ACTIONS as readonly string[]).includes(action))
      throw new RunwayUnresolvedError(`--action takes ${ACTIONS.join(", ")}`);
    const root = repositoryRoot(io.cwd);
    const config = readRunways(root).root.mobile?.[this.app];
    if (config === undefined)
      throw new RunwayUnresolvedError(
        `runway.yaml declares no mobile app ${this.app} under mobile`,
      );
    const easPath = resolve(io.cwd, this.easJson ?? "eas.json");
    const easJson: unknown = existsSync(easPath) ? JSON.parse(readFileSync(easPath, "utf8")) : {};
    const previousCapabilities = await this.capabilitiesAt(root, this.since ?? "HEAD~1");
    if (previousCapabilities === undefined)
      io.output.warn(
        `the capabilities at ${this.since ?? "HEAD~1"} could not be read: no capability note`,
      );

    const findings = easPreflight({
      app: this.app,
      config,
      platform: platform as (typeof PLATFORMS)[number],
      action: action as (typeof ACTIONS)[number],
      profile: this.profile ?? "production",
      easJson,
      previousCapabilities,
    });
    for (const { step, level, message, fix } of findings) {
      const line = `${step}: ${message}; fix: ${fix}`;
      if (level === "error") io.output.error(line);
      else io.output.warn(line);
    }
    const team = appleTeamEnvOf(config);
    for (const [name, value] of Object.entries(team)) io.output.line(`${name}=${value}`);
    const errors = findings.filter((finding) => finding.level === "error").length;
    if (errors > 0) {
      io.output.error(
        `eas ${action} preflight of ${this.app}: ${errors} steps missing; eas would stop on a prompt`,
      );
      return 1;
    }
    io.output.success(
      `eas ${action} preflight of ${this.app}: the non-interactive sequence is in place`,
    );
    return 0;
  }

  /** The app's capabilities in the root runway at `ref`, or `undefined` when that commit or file cannot be read. */
  private async capabilitiesAt(root: string, ref: string): Promise<string[] | undefined> {
    try {
      const text = await this.run("git", ["show", `${ref}:runway.yaml`], { cwd: root });
      const flags = (parse(text) as { mobile?: Record<string, { capabilities?: unknown }> } | null)
        ?.mobile?.[this.app]?.capabilities;
      return Array.isArray(flags)
        ? flags.filter((flag): flag is string => typeof flag === "string")
        : [];
    } catch {
      return undefined;
    }
  }
}
