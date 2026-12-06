/**
 * Stackra file contract:
 * Purpose: `scaffoldConsumerApp(input, deps)`, the `scaffold` consumer made the way a user makes an app, with the core
 *          tree's own built CLI: `stackra create <root> --starter <checkout> --tarballs <tarballs>` (files only: no
 *          doctor, install or git; the `@stackra/*` packages resolve to the packed tarballs through `overrides:`), then
 *          `stackra new service <service> --area app --data` in it, then the matrix `fixture` folder copied into that
 *          service and the matrix `dependencies` added to its `package.json` (what a user's `pnpm add` does: the map stays
 *          sorted by name, so the app's `oxfmt --check .` passes on it). Resolves with one step result each for
 *          `scaffold/create` and `scaffold/service`; a failed create skips the service. A dry run plans both and runs neither.
 * Boundary: writes only `root` (under `--out`); reads the starter checkout, the tarball folder and the fixture; runs
 *           the CLI through `deps.exec` with node, never through a shell, and with `STACKRA_DELEGATED=1`: the app
 *           pins `@stackra/cli` but is not installed yet, so without it the front door (`delegateToAppCli`) refuses
 *           every command but `install` and `stackra new service` never runs; the gate means core's own CLI here.
 *           A scaffold failure is core's own (its create or new is broken), so it is never judged by the allow-list.
 * Runtime: node
 * Governing contract: ADR 0500 (decision 3); ADR 0515 (decision 3: `create --starter`, `--tarballs`); STA-1813
 *                     (FR-013); STA-2705; STA-2869 and STA-3462 (the added map keeps code-point order).
 */
import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { CONSUMER_GATE_SCAFFOLD } from "#node/consumer-gate/constants/consumer-gate-scaffold.constant";
import type { ConsumerGateDeps } from "#node/consumer-gate/types/consumer-gate-deps.type";
import type { ConsumerGateProduct } from "#node/consumer-gate/types/consumer-gate-product.type";
import type { ConsumerGateStepResult } from "#node/consumer-gate/types/consumer-gate-step-result.type";
import { codePointOrder } from "#node/functions/code-point-order.function";
import { sorted } from "#node/functions/sorted.function";

/** A line of a failed CLI run worth showing: an error box line, a pnpm or Node error code, or a FAIL task. */
const ERROR_LINE = /error|ERR_|FAIL|refus|not found|cannot/i;

/**
 * The variables every scaffold step runs with. `STACKRA_DELEGATED=1` makes the CLI run its own copy and never hand the
 * command line to the app's pinned `@stackra/cli` (which the gate installs only later, from the tarballs): the train
 * under test is core's built CLI, so `create` and `new service` must be that copy, not a refusal to run.
 */
const SCAFFOLD_ENV: Readonly<Record<string, string>> = { STACKRA_DELEGATED: "1" };

/** The lines of a failed step's log that say why, at most three; else its last line. */
function failureLines(logFile: string): string[] {
  const lines = existsSync(logFile)
    ? readFileSync(logFile, "utf8")
        .split("\n")
        .map((line) => line.replaceAll(/[│╭╮╰╯─]/g, "").trim())
        .filter((line) => line !== "")
    : [];
  const errors = lines.filter((line) => ERROR_LINE.test(line)).slice(0, 3);
  return errors.length > 0 ? errors : lines.slice(-1);
}

/**
 * Makes the scaffold app.
 *
 * @param input - the core tree, the starter checkout, the app folder to create, the tarball folder, the matrix
 *        entry, where each step logs, and whether to run nothing.
 * @param deps - the process runner.
 * @example
 * scaffoldConsumerApp({ core, starter, root, tarballs, spec, logOf }, deps); // [{ id: "scaffold/create", ... }, ...]
 */
export function scaffoldConsumerApp(
  input: {
    readonly core: string;
    readonly starter: string;
    readonly root: string;
    readonly tarballs: string;
    readonly spec: ConsumerGateProduct;
    readonly logOf: (id: string) => string;
    readonly dryRun?: boolean;
  },
  deps: ConsumerGateDeps,
): ConsumerGateStepResult[] {
  const { core, starter, root, tarballs, spec, logOf } = input;
  const cli = [process.execPath, join(core, CONSUMER_GATE_SCAFFOLD.cli)];
  const service = spec.service as string;
  const steps: { id: string; argv: string[]; cwd: string }[] = [
    {
      id: "scaffold/create",
      argv: [
        ...cli,
        "create",
        root,
        "--yes",
        "--no-interaction",
        "--no-doctor",
        "--no-install",
        "--no-git",
        "--starter",
        starter,
        "--tarballs",
        tarballs,
        "--name",
        CONSUMER_GATE_SCAFFOLD.name,
        "--scope",
        CONSUMER_GATE_SCAFFOLD.scope,
        "--profile",
        spec.profile ?? CONSUMER_GATE_SCAFFOLD.profile,
        // A Workers scaffold (ADR 0542): the root runway sends the deployed services to Cloudflare Workers.
        ...(spec.target === undefined ? [] : ["--target", spec.target]),
      ],
      cwd: dirname(root),
    },
    {
      id: "scaffold/service",
      argv: [
        ...cli,
        "new",
        "service",
        service,
        "--area",
        CONSUMER_GATE_SCAFFOLD.area,
        "--data",
        "--summary",
        CONSUMER_GATE_SCAFFOLD.summary,
      ],
      cwd: root,
    },
  ];
  const results: ConsumerGateStepResult[] = [];
  for (const { id, argv, cwd } of steps) {
    if (input.dryRun) {
      results.push({
        id,
        status: "skipped",
        reason: `dry run: stackra ${argv.slice(2).join(" ")}`,
      });
      continue;
    }
    if (results.some((result) => result.status === "fail")) {
      results.push({ id, status: "skipped", reason: "the app could not be created" });
      continue;
    }
    const code = deps.exec(argv, { cwd, logFile: logOf(id), env: SCAFFOLD_ENV });
    results.push(
      code === 0
        ? { id, code, status: "pass" }
        : { id, code, status: "fail", uncovered: failureLines(logOf(id)) },
    );
  }
  if (results.at(-1)?.status === "pass") {
    cpSync(resolve(core, spec.fixture as string), join(root, "services", service), {
      recursive: true,
    });
    if (spec.dependencies !== undefined) {
      const file = join(root, "services", service, "package.json");
      const manifest = JSON.parse(readFileSync(file, "utf8")) as {
        dependencies?: Record<string, string>;
      };
      // Sorted by name in code-point order, as `pnpm add` writes the map and as the app's `oxfmt --check .` (which
      // sorts package.json dependency maps) expects it: appended after the template's sorted list, the added
      // `@stackra/*` names followed `zod` and the gate's own `format` step failed on the service (STA-3462).
      manifest.dependencies = Object.fromEntries(
        sorted(
          Object.entries({ ...manifest.dependencies, ...spec.dependencies }),
          ([left], [right]) => codePointOrder(left, right),
        ),
      );
      writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
    }
  }
  return results;
}
