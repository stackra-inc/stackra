/**
 * Stackra file contract:
 * Purpose: unit tests of `runDevWorker`: in a Workers dev workspace it exports the service's dev build, starts the
 *          database and migrates it before the Worker starts, writes the dev config, fires the Cron Triggers, starts
 *          `wrangler dev` with the database URL only in its environment, and stops the database, the ticker and the
 *          watcher and removes the dev variables when the Worker stops; an edit under `src/` runs the export and the
 *          migrations again; an edit the Worker stops before (pending, or with gen still running) writes no dev
 *          variables after the stop; a failed migration stops before the Worker starts; a service with no Workers
 *          member is refused; the module seeders run over the direct URL after the migrations, again after an edit,
 *          and a failing one stops before the Worker starts; the dev variables carry the dev run marker naming the dev
 *          database (`pglite`, or `postgres` for a developer's own), by which the Worker's boot seeds in dev
 *          (STA-3793).
 * Boundary: test only; every collaborator is a fake (`DevWorkerDeps`), so no gen, database, wrangler or timer runs.
 *           The dev sign-in key pair is written under the temporary workspace.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1 to 4 and 11); STA-3294 (Q10); STA-3793.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { runDevWorker } from "#node/dev-worker/functions/run-dev-worker.function";
import type { DevWorkerDeps } from "#node/dev-worker/types/dev-worker-deps.type";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { captureIo } from "#node/functions/capture-io.function";
import type { CliContext } from "#node/types/cli-context.type";
import type { ToolRun } from "#node/types/tool-run.type";

import {
  makeWorkerWorkspace,
  WORKER_FACTS,
  type WorkerWorkspace,
} from "./fixtures/dev-worker-workspace.fixture";

const URL = "postgresql://postgres:postgres@127.0.0.1:54329/postgres?sslmode=disable";

let workspace: WorkerWorkspace | undefined;

/** The developer's environment name before each test; the run reads it for the dev sign-in. */
const ENVIRONMENT = process.env["STACKRA_ENVIRONMENT"];

beforeEach(() => {
  // A developer's machine: the dev sign-in variables are handed to the Worker.
  process.env["STACKRA_ENVIRONMENT"] = "dev";
});

afterEach(() => {
  workspace?.dispose();
  workspace = undefined;
  if (ENVIRONMENT === undefined) delete process.env["STACKRA_ENVIRONMENT"];
  else process.env["STACKRA_ENVIRONMENT"] = ENVIRONMENT;
});

/** A context for `cwd`. */
function contextAt(cwd: string): { context: CliContext; output: () => string } {
  const { io, output } = captureIo();
  return {
    context: { cwd, io, values: {}, positionals: [], rest: [], cli: async () => 0 },
    output,
  };
}

/** Fake collaborators that record what they were asked to do. */
function fakes(
  options: {
    migrate?: number;
    /** The seeding's exit code. */
    seed?: number;
    onTool?: () => Promise<void>;
    /** How long each export after the first takes, so a test can stop the Worker while gen runs. */
    reexportMs?: number;
    /** Where the dev database comes from: PGlite by default, or the developer's own URL. */
    source?: "pglite" | "url";
  } = {},
): {
  deps: DevWorkerDeps;
  log: string[];
  tools: ToolRun[];
  change: () => void;
} {
  const log: string[] = [];
  const tools: ToolRun[] = [];
  let onChange: (() => void) | undefined;
  const deps: DevWorkerDeps = {
    exportBuild: async (_root, member) => {
      const again = log.includes(`export ${member}`);
      log.push(`export ${member}`);
      if (again && options.reexportMs !== undefined)
        await new Promise((resolve) => {
          setTimeout(resolve, options.reexportMs);
        });
      return WORKER_FACTS;
    },
    startDatabase: async ({ member }) => {
      log.push(`database ${member}`);
      return {
        url: URL,
        source: options.source ?? "pglite",
        stop: async () => {
          log.push("database stop");
        },
      };
    },
    migrate: async (_context, url) => {
      log.push(`migrate ${url === URL ? "url" : "other"}`);
      return options.migrate ?? 0;
    },
    seed: async (_context, url) => {
      log.push(`seed ${url === URL ? "url" : "other"}`);
      return options.seed ?? 0;
    },
    runTool: async (run) => {
      tools.push(run);
      log.push("tool");
      await options.onTool?.();
      return 0;
    },
    startCrons: ({ crons, origin }) => {
      log.push(`crons ${crons.join("|")} ${origin}`);
      return { stop: () => log.push("crons stop") };
    },
    watch: (folder, change) => {
      log.push(`watch ${folder.endsWith("src") ? "src" : folder}`);
      onChange = change;
      return { close: () => log.push("watch close") };
    },
  };
  return { deps, log, tools, change: () => onChange?.() };
}

describe("runDevWorker", () => {
  it("exports, migrates, then serves the service on local workerd and stops everything after", async () => {
    workspace = makeWorkerWorkspace();
    const { member } = workspace;
    const { context, output } = contextAt(member);
    const { deps, log, tools } = fakes({
      onTool: async () => {
        // While the Worker runs, the dev config and the dev sign-in variables are beside the build.
        expect(existsSync(join(member, ".stackra", "worker", "wrangler.dev.jsonc"))).toBe(true);
        expect(existsSync(join(member, ".stackra", "worker", ".dev.vars"))).toBe(true);
      },
    });
    expect(await runDevWorker(context, deps)).toBe(0);
    expect(log).toEqual([
      "export example",
      "database example",
      "migrate url",
      "seed url",
      "crons * * * * * http://127.0.0.1:4000",
      "watch src",
      "tool",
      "watch close",
      "crons stop",
      "database stop",
    ]);
    expect(tools[0]?.command).toBe("wrangler");
    expect(tools[0]?.env).toEqual({
      CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: URL,
    });
    expect(existsSync(join(member, ".stackra", "worker", ".dev.vars"))).toBe(false);
    expect(output()).toContain("PGlite");
    expect(output()).toContain("no Docker");
    expect(output()).not.toContain(URL);
  });

  it("runs the export and the migrations again after an edit", async () => {
    workspace = makeWorkerWorkspace();
    const { context } = contextAt(workspace.member);
    const fake = fakes({
      onTool: async () => {
        fake.change();
        // The watcher waits for the edits to settle before gen runs.
        await new Promise((resolve) => {
          setTimeout(resolve, 600);
        });
      },
    });
    expect(await runDevWorker(context, fake.deps)).toBe(0);
    expect(fake.log.filter((line) => line === "export example")).toHaveLength(2);
    expect(fake.log.filter((line) => line === "migrate url")).toHaveLength(2);
    expect(fake.log.filter((line) => line === "seed url")).toHaveLength(2);
  });

  it("cancels a pending re-export when the Worker stops, so no dev variables are written after", async () => {
    workspace = makeWorkerWorkspace();
    const { member } = workspace;
    const { context } = contextAt(member);
    const fake = fakes({
      onTool: async () => {
        // An edit just before the Worker stops: its debounce has not fired yet.
        fake.change();
      },
    });
    expect(await runDevWorker(context, fake.deps)).toBe(0);
    await new Promise((resolve) => {
      setTimeout(resolve, 500);
    });
    expect(fake.log.filter((line) => line === "export example")).toHaveLength(1);
    expect(existsSync(join(member, ".stackra", "worker", ".dev.vars"))).toBe(false);
  });

  it("waits for a re-export already running and leaves no dev variables behind", async () => {
    workspace = makeWorkerWorkspace();
    const { member } = workspace;
    const { context } = contextAt(member);
    const fake = fakes({
      reexportMs: 300,
      onTool: async () => {
        fake.change();
        // The debounce fires and gen starts; the Worker stops while it runs.
        await new Promise((resolve) => {
          setTimeout(resolve, 400);
        });
      },
    });
    expect(await runDevWorker(context, fake.deps)).toBe(0);
    expect(fake.log.filter((line) => line === "export example")).toHaveLength(2);
    // The stopped re-export migrated nothing and the database stopped after it, not before.
    expect(fake.log.filter((line) => line === "migrate url")).toHaveLength(1);
    expect(fake.log.at(-1)).toBe("database stop");
    await new Promise((resolve) => {
      setTimeout(resolve, 400);
    });
    expect(existsSync(join(member, ".stackra", "worker", ".dev.vars"))).toBe(false);
  });

  it.each([
    ["pglite", "pglite"],
    ["url", "postgres"],
  ] as const)(
    "marks the local dev run in the dev variables with a %s database (STA-3793)",
    async (source, marker) => {
      workspace = makeWorkerWorkspace();
      const { member } = workspace;
      const { context } = contextAt(member);
      let vars = "";
      const { deps } = fakes({
        source,
        onTool: async () => {
          vars = readFileSync(join(member, ".stackra", "worker", ".dev.vars"), "utf8");
        },
      });
      expect(await runDevWorker(context, deps)).toBe(0);
      expect(vars).toContain(`STACKRA_WORKER_DEV_RUN='${marker}'`);
      // the marker names the database kind only: the URL itself stays in wrangler's environment
      expect(vars).not.toContain(URL);
    },
  );

  it("stops before the Worker when a module seeder fails (STA-3793)", async () => {
    workspace = makeWorkerWorkspace();
    const { context } = contextAt(workspace.member);
    const { deps, log } = fakes({ seed: 4 });
    expect(await runDevWorker(context, deps)).toBe(4);
    expect(log).not.toContain("tool");
    expect(log).toContain("database stop");
  });

  it("stops before the Worker when the migrations fail", async () => {
    workspace = makeWorkerWorkspace();
    const { context } = contextAt(workspace.member);
    const { deps, log } = fakes({ migrate: 3 });
    expect(await runDevWorker(context, deps)).toBe(3);
    expect(log).not.toContain("tool");
    expect(log).toContain("database stop");
  });

  it("refuses a service runway.yaml lists under no Workers member", async () => {
    workspace = makeWorkerWorkspace();
    const { context } = contextAt(join(workspace.root, "services", "billing"));
    await expect(runDevWorker(context, fakes().deps)).rejects.toThrow(CliUsageError);
  });
});
