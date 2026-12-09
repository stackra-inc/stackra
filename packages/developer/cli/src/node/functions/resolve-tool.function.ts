/**
 * Stackra file contract:
 * Purpose: `resolveTool(task, member, options)`, the one tool process a member command starts, chosen by the
 *          member's layout and target: Vite for a web or PWA target, Expo for iOS and Android, tsdown for a package,
 *          Wrangler for a worker, the generated Encore app for a service, for the docs app React Router when gen
 *          assembled a Fumadocs site (`react-router dev`, and `react-router build` for `build` and for `lint`, whose
 *          link check reads the build, STA-2026) and Mintlify otherwise (`dev`, `validate` and `broken-links`, in the
 *          `.stackra/site/` gen assembles, or in `src/` for a docs app not yet moved to that layout, STA-1316),
 *          and vitest, tsc
 *          and oxlint everywhere (`--tier int` runs the `.stackra/vitest.int.config.ts` gen writes for a member with an
 *          `.int.test.ts`, `--tier contract` the `.stackra/vitest.contract.config.ts` it writes for one with a
 *          `.contract.test.ts`, `--tier load` the `.stackra/vitest.load.config.ts` it writes for one with a
 *          `.load.test.ts`, whose files drive k6 against the subject, STA-317, and `--tier worker` the
 *          `.stackra/vitest.worker.config.ts` it writes for one with a `.worker.test.ts`, run on workerd through
 *          Miniflare, ADR 0542; `--coverage` runs the unit tier under the member's coverage floor, ADR 0182 decision 2;
 *          `--tier wiring` runs a service's generated wiring suite: the delivered engine's test run from outside, whose
 *          test command is the member's `stackra test` again, told the tier by `STACKRA_TEST_TIER`, and Vitest with
 *          `.stackra/vitest.wiring.config.ts` from inside, STA-2838). A service an environment sends to Cloudflare
 *          Workers builds with `wrangler deploy --dry-run` on the id-free config `stackra runway workers:export` writes
 *          (`.stackra/worker/wrangler.jsonc`). Each tool reads the config gen wrote into `.stackra/` when there is
 *          one, otherwise the
 *          member-root config it finds itself. A service's dev run and its outer wiring run start the engine in the
 *          service's engine root outside the source tree (`engineRootOf`, where gen wrote the engine tree; ADR 0091,
 *          amendment of 2026-12-09), never in the member. A service's dev run never opens the runtime's dashboard in a browser
 *          (`--browser=never`), serves on the gateway port of the dev facts `stackra dev` wrote (`--port`, so a lane
 *          above 0 gets its shifted port), is called `the service runtime` in the CLI's messages and has the runtime's
 *          start banner filtered from its output (`runtimeBannerFilter`; plan item A48).
 * Boundary: pure apart from checking which generated configs exist, whether a Fumadocs site's dependencies are
 *           installed, reading a docs app's dev port from its `runway.yaml` (`environments.dev.port`, the one place
 *           a port is written), reading the gateway port from the workspace's dev facts, and reading the engine cache's
 *           delivery record (`engineRun`: a service's `dev` and its outer wiring run use the delivered, pinned engine,
 *           never one on PATH);
 *           starts nothing. A combination with no tool is refused with the reason, never guessed, and a Fumadocs site
 *           with no installed dependencies with the one command to run first (STA-2026, FR-008).
 * Runtime: node
 * Governing contract: ADR 0295 (decisions 2 and 5: targets pick the outputs; tool configs live in `.stackra/`); ADR
 *                     0091 and 0124 (Encore is generated into `stackra-encore`); ADR 0182 (test tiers); ADR 0284
 *                     (workers on Wrangler); ADR 0296 (decision 1: the dev facts); plan item A48 (2026-12-04
 *                     amendment, steps A to C); ADR 0542 (decisions 1 and 11: the Workers build and the `worker` tier); ADR 0091 (amendment
 *                     of 2026-12-09: the engine root); STA-3916.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  DOCS_CONFIG_FILE,
  DOCS_SITE_DIR,
  ENCORE_SERVICES_DIR,
  ENCORE_WIRING_CONFIG,
  TYPECHECK_TSCONFIG,
} from "@stackra/gen";
import { engineRootOf } from "@stackra/runway/node";
import { parse } from "yaml";

import { TEST_TIER_VARIABLE } from "#node/constants/test-tier-variable.constant";
import { engineRun } from "#node/engine/functions/engine-run.function";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { runtimeBannerFilter } from "#node/functions/runtime-banner-filter.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";
import type { Member } from "#node/types/member.type";
import type { ToolRun } from "#node/types/tool-run.type";
import type { ToolTask } from "#node/types/tool-task.type";

/** The targets Vite and Playwright serve. */
const WEB_TARGETS = new Set(["web", "pwa"]);

/** The targets Expo and Maestro serve. */
const NATIVE_TARGETS = new Set(["ios", "android"]);

/** The test tiers a member command runs; the other tiers of ADR 0182 run under their own tasks. */
const TIERS = new Set(["unit", "int", "contract", "load", "worker", "e2e", "wiring"]);

/** The id-free Workers build config `stackra runway workers:export` writes for a service (`WORKER_SERVICE_FILES.build`). */
const WORKER_BUILD_CONFIG = ".stackra/worker/wrangler.jsonc";

/** The Workers entry gen writes for a service an environment sends to Workers (gen's `WORKER_FILES.entry`). */
const WORKER_ENTRY = ".stackra/entry/worker.ts";

/**
 * Where `stackra dev` writes the resolved dev facts, under the workspace root. `@stackra/runway` keeps the same path
 * as its internal `DEV_FACTS_PATH`, which its entries do not export; the file itself is the contract (ADR 0296).
 */
const DEV_FACTS_FILE = join(".stackra", "dev", "ports.json");

/** What the CLI's messages call a service's dev process, so no vendor's name is printed (plan item A48). */
const SERVICE_RUNTIME = "the service runtime";

/**
 * The gateway port the dev facts give the service runtime (`infra.gateway.port`, lane shift applied by
 * `writeDevFacts`), or undefined when there are no facts or no gateway, and the runtime keeps its own default.
 */
function gatewayPort(memberRoot: string): number | undefined {
  const file = join(workspaceRoot(memberRoot), DEV_FACTS_FILE);
  if (!existsSync(file)) return undefined;
  try {
    const facts = JSON.parse(readFileSync(file, "utf8")) as {
      infra?: { gateway?: { port?: unknown } };
    };
    const port = facts.infra?.gateway?.port;
    return typeof port === "number" && Number.isInteger(port) ? port : undefined;
  } catch {
    // `stackra dev` checks the facts before writing them; a file broken since then leaves the runtime's default.
    return undefined;
  }
}

/**
 * The tool process for `task` in `member`.
 *
 * @param task - the command.
 * @param member - the member it runs in.
 * @param options - `target` picks one of an app's targets; `tier` picks the test tier (default `unit`); `coverage`
 *                  measures the unit tier against the member's coverage floor; `engineTest` says the process runs as
 *                  the engine test run's test command (`insideEngineTest`).
 * @throws CliUsageError when `target` is not one of the app's targets, `tier` is unknown, or `coverage` is asked of
 *         a tier other than `unit`.
 * @throws Error when no tool serves this task for this member, naming why.
 * @example
 * resolveTool("dev", readMember("apps/web"), {});
 * // { command: "vite", args: ["--config", ".stackra/vite.config.ts"], cwd: "/repo/apps/web" }
 */
export function resolveTool(
  task: ToolTask,
  member: Member,
  options: {
    readonly target?: string | undefined;
    readonly tier?: string | undefined;
    readonly coverage?: boolean | undefined;
    readonly engineTest?: boolean | undefined;
  },
): ToolRun {
  const { root, layout, targets } = member;
  const at = (command: string, args: readonly string[], cwd = root): ToolRun => ({
    command,
    args,
    cwd,
  });
  const config = (file: string): readonly string[] =>
    existsSync(join(root, ".stackra", file)) ? ["--config", `.stackra/${file}`] : [];
  const refuse = (why: string): never => {
    throw new Error(`stackra ${task} has no tool for ${root}: ${why}`);
  };

  const target = options.target;
  if (target !== undefined && !targets.includes(target)) {
    throw new CliUsageError(
      targets.length === 0
        ? `--target needs an app with targets; ${root} has none`
        : `unknown target: ${target} (this app has ${targets.join(", ")})`,
    );
  }
  const web =
    target === undefined ? targets.some((t) => WEB_TARGETS.has(t)) : WEB_TARGETS.has(target);
  const native =
    target === undefined
      ? !web && targets.some((t) => NATIVE_TARGETS.has(t))
      : NATIVE_TARGETS.has(target);
  const platform = target === undefined ? [] : [`--${target}`];

  if (layout === "docs") {
    // The site gen assembles; a docs app not yet swept to the clean layout keeps Mintlify's root in src/.
    const site = existsSync(join(root, DOCS_CONFIG_FILE))
      ? join(root, DOCS_SITE_DIR)
      : join(root, "src");
    const port = (): readonly string[] => {
      const runway = join(root, "runway.yaml");
      const { environments } = existsSync(runway)
        ? ((parse(readFileSync(runway, "utf8")) ?? {}) as {
            environments?: { dev?: { port?: unknown } };
          })
        : {};
      const value = environments?.dev?.port;
      return typeof value === "number" ? ["--port", String(value)] : [];
    };
    if (existsSync(join(site, "react-router.config.ts"))) {
      // The Fumadocs site imports its packages from the member's dependencies (STA-2026).
      if (!existsSync(join(root, "node_modules", "@react-router", "dev")))
        return refuse("the docs site's dependencies are not installed: run `pnpm install` first");
      if (task === "dev") return at("react-router", ["dev", ...port()], site);
      if (task === "build" || task === "lint") return at("react-router", ["build"], site);
      return refuse(
        "the docs app runs React Router, which serves `dev`, `build` and `lint` (the link check reads the build)",
      );
    }
    if (task === "dev") return at("mint", ["dev", ...port()], site);
    if (task === "build") return at("mint", ["validate"], site);
    if (task === "lint") return at("mint", ["broken-links"], site);
    return refuse("the docs app runs Mintlify, which serves `dev`, `build` and `lint`");
  }

  switch (task) {
    case "lint": {
      return at("oxlint", ["."]);
    }
    case "typecheck": {
      // A service's paths exist for Encore; tsc would apply them to every package it compiles, so gen's config drops
      // them and each package's `#` imports resolve through its own package.json (STA-2681).
      if (layout === "service" && existsSync(join(root, TYPECHECK_TSCONFIG)))
        return at("tsc", ["--noEmit", "-p", TYPECHECK_TSCONFIG]);
      return at("tsc", ["--noEmit"]);
    }
    case "test": {
      const tier = options.tier ?? "unit";
      if (!TIERS.has(tier))
        throw new CliUsageError(
          `unknown tier: ${tier} (expected unit, int, contract, load, worker, e2e or wiring)`,
        );
      if (options.coverage === true && tier !== "unit")
        throw new CliUsageError(`--coverage measures the unit tier, not ${tier}`);
      if (tier === "unit") {
        const coverage = options.coverage === true ? ["--coverage"] : [];
        return at("vitest", ["run", ...config("vitest.config.ts"), ...coverage]);
      }
      if (tier === "wiring") {
        // Gen writes the suite and this config into the engine tree of a service that runs as a generated app; nobody
        // authors one. Inside the engine's test run the working folder is already the engine root.
        if (layout !== "service") return refuse("the wiring suite runs in a service");
        const engineRoot = options.engineTest === true ? root : engineRootOf(root);
        if (!existsSync(join(engineRoot, ENCORE_WIRING_CONFIG)))
          return refuse(
            `gen wrote no ${ENCORE_WIRING_CONFIG}: the service needs a generated app, vitest and @stackra/vitest-config`,
          );
        // Inside: the runtime, the app's metadata and the migrated test database are set up; run the suite.
        if (options.engineTest === true)
          return at("vitest", ["run", "--config", ENCORE_WIRING_CONFIG]);
        // Outside: the delivered engine's test run (V6) runs the member's `test` script (`stackra test`) inside, and
        // the tier travels with it. The engine's own variables (telemetry off) stay beside it.
        const engine = engineRun(["test"], engineRoot);
        return { ...engine, env: { ...engine.env, [TEST_TIER_VARIABLE]: "wiring" } };
      }
      if (tier === "int" || tier === "contract" || tier === "worker") {
        // Gen writes this config for a package or service that has an `.<tier>.test.ts`; nobody authors one.
        const what = { int: "integration", contract: "contract", worker: "workerd" }[tier];
        if (layout !== "package" && layout !== "service")
          return refuse(`${what} tests run in a package or a service`);
        const file = `vitest.${tier}.config.ts`;
        return existsSync(join(root, ".stackra", file))
          ? at("vitest", ["run", ...config(file)])
          : refuse(`gen wrote no .stackra/${file}, so the member has no \`.${tier}.test.ts\``);
      }
      if (tier === "load") {
        // Gen writes this config for a package or service that has a `.load.test.ts`; nobody authors one (STA-317).
        if (layout !== "package" && layout !== "service")
          return refuse("load tests run in a package or a service");
        return existsSync(join(root, ".stackra", "vitest.load.config.ts"))
          ? at("vitest", ["run", ...config("vitest.load.config.ts")])
          : refuse(
              "gen wrote no .stackra/vitest.load.config.ts, so the member has no `.load.test.ts`",
            );
      }
      if (layout === "package") {
        // Gen writes this config for a package that has a `<name>.e2e.page.tsx`; nobody authors one.
        return existsSync(join(root, ".stackra", "playwright.e2e.config.ts"))
          ? at("playwright", ["test", ...config("playwright.e2e.config.ts")])
          : refuse(
              "gen wrote no .stackra/playwright.e2e.config.ts: add a src/**/__tests__/<name>.e2e.page.tsx",
            );
      }
      if (layout !== "app") return refuse("e2e tests run in an app or a package");
      if (native) return at("maestro", ["test", ".stackra/maestro"]);
      if (web || targets.includes("desktop")) {
        return at("playwright", ["test", ...config("playwright.config.ts")]);
      }
      return refuse("the app declares no targets");
    }
    case "dev": {
      if (layout === "worker") return at("wrangler", ["dev", ...config("wrangler.jsonc")]);
      if (layout === "service") {
        // The engine's `run` in the service's engine root, outside the source tree, where gen wrote the engine tree
        // (ADR 0091, amendment of 2026-12-09); the engine discovers the services there. Always the delivered, pinned
        // engine with telemetry off, never a program on PATH (`engineRun`, V6). The refusal names no folder: the
        // generated folder's name is the runtime vendor's, which the CLI never prints.
        const engineRoot = engineRootOf(root);
        if (!existsSync(join(engineRoot, ENCORE_SERVICES_DIR)))
          return refuse(
            `gen has not written ${SERVICE_RUNTIME} yet: run \`stackra gen --engine\` first`,
          );
        const port = gatewayPort(root);
        return {
          ...engineRun(
            [
              "run",
              // The runtime's default (`auto`) opens its dashboard in a browser on every start (A48 step A).
              "--browser=never",
              // A lane above 0 shifts the gateway port in the dev facts; without this the runtime keeps its default.
              ...(port === undefined ? [] : [`--port=${port}`]),
            ],
            engineRoot,
          ),
          label: SERVICE_RUNTIME,
          filter: runtimeBannerFilter,
        };
      }
      if (layout !== "app") return refuse(`a ${layout} has nothing to serve`);
      if (web) return at("vite", [...config("vite.config.ts")]);
      if (native) return at("expo", ["start", ...platform]);
      return refuse(
        target === "desktop"
          ? "the desktop target has no dev tool yet"
          : "the app declares no targets",
      );
    }
    case "build": {
      // From the member root, with no --config: tsdown would take `.stackra/` as its cwd, where the generated
      // `.stackra/entry/*` paths do not resolve. The root config is gen's shim or an authored one importing it.
      if (layout === "package") return at("tsdown", []);
      if (layout === "service" && existsSync(join(root, WORKER_BUILD_CONFIG))) {
        // A service sent to Cloudflare Workers: the bundle wrangler would upload, from the id-free build config.
        return at("wrangler", [
          "deploy",
          "--dry-run",
          "--outdir",
          "dist/worker",
          "--config",
          WORKER_BUILD_CONFIG,
        ]);
      }
      if (layout === "service" && existsSync(join(root, WORKER_ENTRY)))
        return refuse(
          "gen wrote the Workers entry but no build config: run `stackra runway workers:export --env <environment>` first",
        );
      if (layout === "worker") {
        return at("wrangler", [
          "deploy",
          "--dry-run",
          "--outdir",
          "dist",
          ...config("wrangler.jsonc"),
        ]);
      }
      if (layout !== "app") return refuse(`no build tool for a ${layout} yet`);
      if (web) return at("vite", ["build", ...config("vite.config.ts")]);
      if (native) return at("expo", ["export", "--platform", target ?? "all"]);
      return refuse(
        target === "desktop"
          ? "the desktop target has no build tool yet"
          : "the app declares no targets",
      );
    }
    case "start": {
      if (layout === "app" && web) return at("vite", ["preview", ...config("vite.config.ts")]);
      return refuse("`start` previews an app's web build");
    }
  }
}
