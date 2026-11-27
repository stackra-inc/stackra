/**
 * Stackra file contract:
 * Purpose: `toolCommand(task, summary)`, the `stackra dev|build|start|typecheck|test|lint` commands. In a member it
 *          runs gen first (except for `lint`, and for members without `stackra.config.ts`), so the tool always sees
 *          fresh generated configs and entries, then starts the tool `resolveTool` picks. At the workspace root it fans
 *          out through `turbo run <task>`, whose member scripts call `stackra <task>` again: the task's `TASKS` entry
 *          (A45), printed before it runs, with the words after `--` added.
 *          A docs app (`src/config/docs.config.ts`, STA-1316) always runs gen first, `lint` included, since the
 *          checks read the site gen assembles: `dev` keeps gen watching `src/` while the site's dev server runs. For a
 *          Mintlify site `lint` runs `mint broken-links`, then `mint a11y`; for a Fumadocs site (STA-2026) it builds the
 *          site, then runs `checkDocsLinks` over the build and exits 1 naming each broken link by page (the
 *          accessibility check is the app's e2e tier).
 *          A package gen wrote no entry for (a fresh `stackra new package`, nothing under `src/` yet) and with no
 *          tsdown config of its own has nothing to build: `build` says so and exits 0 instead of starting tsdown. A
 *          service has nothing to build either: Encore builds it at deploy (ADR 0091). `dev` adds the workspace's dev
 *          secret values and, in a service, the dev sign-in variables (`devIssuerEnv`, STA-2795). A service's `dev` first
 *          refuses an app pinned to another engine version and delivers the pinned engine (`deliverEngine`, loop 1
 *          step 8). `dev --verbose` (or `STACKRA_VERBOSE=1` in the environment) shows the tool's raw output: the output
 *          filter `resolveTool` names (the service runtime's banner, plan item A48) is dropped, and a root run hands
 *          `STACKRA_VERBOSE=1` to turbo, whose member runs read it.
 *          A member's `dev` (a docs site's too) copies the tool's output into the repository's dev log (`devLogTee` into
 *          `.stackra/logs/dev.ndjson`, redacted), still printing everything (the lines the output filter keeps, unless
 *          `--verbose`), so the local MCP's `logs` and `last_error` tools can read what the server said (STA-2889). A
 *          tool that draws an interactive screen (Expo, Wrangler) keeps the terminal's stdout, so only its stderr reaches
 *          the log; `--no-log` runs the tool with the terminal alone and writes no dev log.
 * Boundary: starts at most one tool (two in sequence for a Mintlify docs app's `lint`); a gen refusal stops before
 *           the tool and exits 1.
 * Runtime: node
 * Governing contract: ADR 0295 (decision 5: tools read the configs gen writes); the task vocabulary rule (root
 *                     commands run `turbo run <task>`); ADR 0182 (test tiers); amendment 2026-12-04 item A45; plan item
 *                     A48 (2026-12-04 amendment, step C: a way to see the raw output).
 */
import { existsSync } from "node:fs";
import { join, relative } from "node:path";

import { DOCS_CONFIG_FILE, formatGenError } from "@stackra/gen";
import { watchDocsSite } from "@stackra/gen/node";
import { devLogFile } from "@stackra/runway/node";

import { devInfraEnv } from "#node/dev-infra/functions/dev-infra-env.function";
import { devIssuerEnv } from "#node/dev-issuer/functions/dev-issuer-env.function";
import { devSecretEnv } from "#node/dev-secrets/functions/dev-secret-env.function";
import { ENGINE_ENV } from "#node/engine/constants/engine-env.constant";
import { checkAppEnginePin } from "#node/engine/functions/check-app-engine-pin.function";
import { deliverEngine } from "#node/engine/functions/deliver-engine.function";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { resolveTask } from "#node/front-door/functions/resolve-task.function";
import { runTask } from "#node/front-door/functions/run-task.function";
import { checkDocsLinks } from "#node/functions/check-docs-links.function";
import { devLogTee } from "#node/functions/dev-log-tee.function";
import { readMember } from "#node/functions/read-member.function";
import { resolveTool } from "#node/functions/resolve-tool.function";
import { runGen } from "#node/functions/run-gen.function";
import { runProcess } from "#node/functions/run-process.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";
import type { CliCommand } from "#node/types/cli-command.type";
import type { ToolTask } from "#node/types/tool-task.type";

/** The member-root config names tsdown finds itself. */
const TSDOWN_CONFIGS = [
  "tsdown.config.ts",
  "tsdown.config.mts",
  "tsdown.config.js",
  "tsdown.config.mjs",
];

/** The variable a root `stackra dev --verbose` hands its member runs through turbo (the starter passes `STACKRA_*`). */
const VERBOSE_VARIABLE = "STACKRA_VERBOSE";

/** The options each task accepts. */
const OPTIONS: Readonly<Record<ToolTask, CliCommand["options"]>> = {
  // `--verbose` is the console's global flag by name; `dev` parses its own line, so it declares the flag itself.
  dev: {
    target: { type: "string" },
    verbose: { type: "boolean", short: "v" },
    "no-log": { type: "boolean" },
  },
  build: { target: { type: "string" } },
  start: {},
  typecheck: {},
  test: { tier: { type: "string" }, target: { type: "string" } },
  lint: {},
};

/** Whether gen wrote a tsdown config for the member's entries, or the member keeps one of its own. */
function hasTsdownConfig(cwd: string): boolean {
  return [".stackra/tsdown.config.ts", ...TSDOWN_CONFIGS].some((file) =>
    existsSync(join(cwd, file)),
  );
}

/**
 * The command that runs `task`.
 *
 * @param task - the command name, also the Turborepo task.
 * @param summary - its line in `stackra --help`.
 * @example
 * toolCommand("build", "Generate, then build the member");
 */
export function toolCommand(task: ToolTask, summary: string): CliCommand {
  const options = OPTIONS[task] ?? {};
  // A flag takes no value in the usage line; any other option shows its value's name.
  const flags = Object.entries(options).map(([name, option]) =>
    option.type === "boolean" ? ` [--${name}]` : ` [--${name} <${name}>]`,
  );
  return {
    name: task,
    summary,
    usage: `stackra ${task}${flags.join("")}`,
    options,
    async run({ cwd, values, rest, io }) {
      const target = typeof values["target"] === "string" ? values["target"] : undefined;
      const tier = typeof values["tier"] === "string" ? values["tier"] : undefined;
      // The flag in this run, or the variable a root run (or the developer) set for every member run.
      const verbose =
        values["verbose"] === true || ["1", "true"].includes(process.env[VERBOSE_VARIABLE] ?? "");
      const log = values["no-log"] !== true;

      if (existsSync(join(cwd, "pnpm-workspace.yaml"))) {
        if (target !== undefined)
          throw new CliUsageError("--target picks one app's target; run it in the app");
        if (!log)
          throw new CliUsageError("--no-log applies to one member's dev; run it in the member");
        if (tier !== undefined && tier !== "unit" && tier !== "e2e") {
          throw new CliUsageError(`unknown tier: ${tier} (expected unit or e2e)`);
        }
        const turboTask = tier === "e2e" ? "test:e2e" : task;
        // turbo starts the members with `stackra <task>` and no flags, so the variable carries --verbose to them.
        const env = values["verbose"] === true ? { [VERBOSE_VARIABLE]: "1" } : undefined;
        // A45: at the root the command is the task's `TASKS` entry (or the app's override of it), printed before it
        // runs, with the words after `--` passed on; `start` has no entry and keeps its plain fan-out.
        if (resolveTask(turboTask, cwd) !== undefined)
          return runTask(turboTask, rest, cwd, io, env);
        return runProcess(
          {
            command: "turbo",
            args: ["run", turboTask, ...rest],
            cwd,
            ...(env === undefined ? {} : { env }),
          },
          io,
        );
      }

      const docs = existsSync(join(cwd, DOCS_CONFIG_FILE));
      if (docs || (task !== "lint" && existsSync(join(cwd, "stackra.config.ts")))) {
        if (!(await runGen(cwd, { base: cwd }, io))) return 1;
      }
      const member = readMember(cwd);
      if (task === "build" && member.layout === "package" && !hasTsdownConfig(cwd)) {
        io.out(`nothing to build in ${cwd}: gen wrote no entry\n`);
        return 0;
      }
      if (task === "build" && member.layout === "service") {
        io.out(`nothing to build in ${cwd}: the service runtime builds a service at deploy\n`);
        return 0;
      }
      // A service's dev run uses the pinned engine: refuse an app pinned to another version before anything starts,
      // then deliver it (a verified download on first use, the cache afterwards) so `resolveTool` finds it (V6, R16).
      if (task === "dev" && member.layout === "service") {
        const deprecation = checkAppEnginePin(workspaceRoot(cwd), undefined, cwd);
        if (deprecation !== undefined) io.err(`${deprecation}\n`);
        await deliverEngine({ log: (line) => io.err(`${line}\n`) });
      }
      const resolved = resolveTool(task, member, { target, tier });
      // Verbose: the tool's own output, untouched (the service runtime's banner included).
      const { filter, ...unfiltered } = resolved;
      const tool = verbose || filter === undefined ? unfiltered : resolved;
      if (docs && task === "lint") {
        const code = await runProcess(tool, io);
        if (code !== 0) return code;
        if (tool.command === "mint") return runProcess({ ...tool, args: ["a11y"] }, io);
        const broken = checkDocsLinks(join(tool.cwd, "build", "client"));
        for (const { page, link, reason } of broken) io.err(`${page}: ${link} (${reason})\n`);
        if (broken.length > 0) return 1;
        io.out("every internal link resolves\n");
        return 0;
      }
      // A docs site regenerates as its pages change. A member's local run gets the dev compose's addresses (STA-2664),
      // then the workspace's generated dev values for the secrets this member declares (STA-2679), which win over them.
      // The compose sees the run's whole environment, so its placeholder AWS keys stay out when the run has a
      // credential of its own. In a service it also gets the dev sign-in: the dev issuer's public key and
      // STACKRA_ENVIRONMENT=dev (STA-2795). Either way the output is copied into the dev log the local MCP reads
      // (STA-2889), unless `--no-log` asks for the terminal alone.
      if (task === "dev") {
        const watcher = docs
          ? watchDocsSite(
              cwd,
              ({ errors, changed }) => {
                for (const error of errors) io.err(`${formatGenError(error)}\n`);
                for (const path of changed) io.out(`wrote ${path}\n`);
              },
              (error) => io.err(`gen: ${error instanceof Error ? error.message : String(error)}\n`),
            )
          : undefined;
        const tee = log
          ? devLogTee(
              devLogFile(cwd),
              relative(workspaceRoot(cwd), cwd) || ".",
              // A labelled run is named by its label, so the log never names the program's vendor (plan item A48).
              tool.label ?? [tool.command, ...tool.args].join(" "),
              (error) => io.err(`stackra: the dev log is not written: ${error.message}\n`),
            )
          : undefined;
        let code: number | undefined;
        try {
          let run = tool;
          if (!docs) {
            const secrets = devSecretEnv(cwd);
            const infra = devInfraEnv(cwd, { ...process.env, ...tool.env, ...secrets });
            const issuer = await devIssuerEnv(cwd, member.layout, { ...process.env, ...tool.env });
            // The engine's own variables (telemetry off) go last, so no dev value can switch them back.
            const engine = member.layout === "service" ? ENGINE_ENV : {};
            run = { ...tool, env: { ...tool.env, ...infra, ...secrets, ...issuer, ...engine } };
          }
          code = await runProcess(tee === undefined ? run : { ...run, tee: tee.write }, io);
          return code;
        } finally {
          tee?.end(code);
          watcher?.close();
        }
      }
      return runProcess(tool, io);
    },
  };
}
