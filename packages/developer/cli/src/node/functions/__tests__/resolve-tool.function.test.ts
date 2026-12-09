/**
 * Stackra file contract:
 * Purpose: unit tests of `resolveTool`: the tool per task, layout and target, the generated `.stackra/` config passed
 *          when it exists, Mintlify in `.stackra/site/` for a docs app with `docs.config.ts` (STA-1316), React Router
 *          there once gen assembled a Fumadocs site and its dependencies are installed (STA-2026), and the
 *          refusals (unknown target or tier as usage errors, no tool as a plain error); a service's `dev` runs the
 *          delivered engine from the user cache with telemetry off, and refuses an empty cache (V6, loop 1 step 8). It
 *          never opens the runtime's dashboard (`--browser=never`), serves on the dev facts' gateway port so a lane
 *          above 0 gets its shifted port, carries the label and banner filter of the service runtime, and its refusal
 *          names neither the runtime nor its generated folder (plan item A48). The worker tier and a Workers service's
 *          build (ADR 0542) run from gen's and the export's configs. The int and contract tiers run through
 *          the configs gen writes (STA-2837). A service's wiring tier runs the delivered engine's test run outside,
 *          with the tier in `STACKRA_TEST_TIER` beside telemetry off, and Vitest with gen's wiring config inside; it
 *          refuses without that config and outside a service (STA-2838). Both engine runs start in the service's
 *          engine root outside the source tree, where gen wrote the engine tree (ADR 0091, amendment of 2026-12-09).
 * Boundary: test only; writes throwaway members in the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0295 (decisions 2 and 5); ADR 0182; ADR 0284; ADR 0296
 *                     (decision 1); plan item A48 (2026-12-04 amendment, steps A to C); STA-3916.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { engineRootOf } from "@stackra/runway/node";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { ENGINE_CACHE_FILES } from "#node/engine/constants/engine-cache-files.constant";
import { enginePlace } from "#node/engine/functions/engine-place.function";

import { CliUsageError } from "#node/errors/cli-usage.error";
import { resolveTool } from "#node/functions/resolve-tool.function";
import { runtimeBannerFilter } from "#node/functions/runtime-banner-filter.function";
import type { Member } from "#node/types/member.type";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-cli-"));
  // Engine roots go under the test's folder, never the user's cache.
  vi.stubEnv("STACKRA_ENGINE_CACHE", join(root, "engine-cache"));
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(root, { recursive: true, force: true });
});

const member = (layout: Member["layout"], targets: readonly string[] = []): Member => ({
  root,
  layout,
  targets,
});

const generated = (file: string) => {
  mkdirSync(join(root, ".stackra"), { recursive: true });
  writeFileSync(join(root, ".stackra", file), "");
};

describe("resolveTool", () => {
  it("lints and type-checks every code member in place", () => {
    for (const layout of ["app", "package", "service", "worker", "tooling"] as const) {
      expect(resolveTool("lint", member(layout), {})).toEqual({
        command: "oxlint",
        args: ["."],
        cwd: root,
      });
      expect(resolveTool("typecheck", member(layout), {})).toEqual({
        command: "tsc",
        args: ["--noEmit"],
        cwd: root,
      });
    }
  });

  it("type-checks a service on gen's tsconfig without paths once gen wrote it", () => {
    generated("tsconfig.typecheck.json");
    expect(resolveTool("typecheck", member("service"), {})).toEqual({
      command: "tsc",
      args: ["--noEmit", "-p", ".stackra/tsconfig.typecheck.json"],
      cwd: root,
    });
    expect(resolveTool("typecheck", member("package"), {}).args).toEqual(["--noEmit"]);
  });

  it("passes the generated config when gen wrote one, and none otherwise", () => {
    expect(resolveTool("test", member("package"), {}).args).toEqual(["run"]);
    generated("vitest.config.ts");
    expect(resolveTool("test", member("package"), {}).args).toEqual([
      "run",
      "--config",
      ".stackra/vitest.config.ts",
    ]);
  });

  it("serves, builds and previews a web app with Vite", () => {
    generated("vite.config.ts");
    const web = member("app", ["web"]);
    expect(resolveTool("dev", web, {})).toEqual({
      command: "vite",
      args: ["--config", ".stackra/vite.config.ts"],
      cwd: root,
    });
    expect(resolveTool("build", web, {}).args).toEqual([
      "build",
      "--config",
      ".stackra/vite.config.ts",
    ]);
    expect(resolveTool("start", web, {}).args).toEqual([
      "preview",
      "--config",
      ".stackra/vite.config.ts",
    ]);
  });

  it("serves and exports a mobile app with Expo, per target", () => {
    const mobile = member("app", ["ios", "android"]);
    expect(resolveTool("dev", mobile, {})).toEqual({ command: "expo", args: ["start"], cwd: root });
    expect(resolveTool("dev", mobile, { target: "ios" }).args).toEqual(["start", "--ios"]);
    expect(resolveTool("build", mobile, {}).args).toEqual(["export", "--platform", "all"]);
    expect(resolveTool("build", mobile, { target: "android" }).args).toEqual([
      "export",
      "--platform",
      "android",
    ]);
  });

  it("runs e2e with Playwright for web and desktop and Maestro for native", () => {
    generated("playwright.config.ts");
    const consoleApp = member("app", ["web", "pwa", "desktop"]);
    expect(resolveTool("test", consoleApp, { tier: "e2e" })).toEqual({
      command: "playwright",
      args: ["test", "--config", ".stackra/playwright.config.ts"],
      cwd: root,
    });
    expect(resolveTool("test", consoleApp, { tier: "e2e", target: "desktop" }).command).toBe(
      "playwright",
    );
    expect(resolveTool("test", member("app", ["ios", "android"]), { tier: "e2e" })).toEqual({
      command: "maestro",
      args: ["test", ".stackra/maestro"],
      cwd: root,
    });
  });

  it("runs a package's e2e tier with the Playwright config gen wrote, and refuses without one", () => {
    expect(() => resolveTool("test", member("package"), { tier: "e2e" })).toThrow(
      "gen wrote no .stackra/playwright.e2e.config.ts",
    );
    generated("playwright.e2e.config.ts");
    expect(resolveTool("test", member("package"), { tier: "e2e" })).toEqual({
      command: "playwright",
      args: ["test", "--config", ".stackra/playwright.e2e.config.ts"],
      cwd: root,
    });
    expect(() => resolveTool("test", member("service"), { tier: "e2e" })).toThrow(
      "e2e tests run in an app or a package",
    );
  });

  it("builds a package with tsdown and serves and dry-runs a worker with Wrangler", () => {
    expect(resolveTool("build", member("package"), {})).toEqual({
      command: "tsdown",
      args: [],
      cwd: root,
    });
    // Never `--config .stackra/…`: tsdown would take `.stackra/` as cwd; the root shim loads the generated config.
    generated("tsdown.config.ts");
    expect(resolveTool("build", member("package"), {}).args).toEqual([]);
    generated("wrangler.jsonc");
    expect(resolveTool("dev", member("worker"), {}).args).toEqual([
      "dev",
      "--config",
      ".stackra/wrangler.jsonc",
    ]);
    expect(resolveTool("build", member("worker"), {}).args).toEqual([
      "deploy",
      "--dry-run",
      "--outdir",
      "dist",
      "--config",
      ".stackra/wrangler.jsonc",
    ]);
  });

  it("runs a service's generated app in its engine root with the delivered engine, and refuses before gen wrote it", () => {
    expect(() => resolveTool("dev", member("service"), {})).toThrow(
      /run `stackra gen --engine` first/,
    );
    // The refusal names neither the runtime's vendor nor the generated folder, whose name is the vendor's.
    expect(() => resolveTool("dev", member("service"), {})).not.toThrow(/encore/i);
    // A tree in the member is not the engine tree: the engine runs only in the engine root (ADR 0091, 2026-12-09).
    mkdirSync(join(root, "stackra-encore"), { recursive: true });
    expect(() => resolveTool("dev", member("service"), {})).toThrow(/stackra gen --engine/);
    // Private, as gen makes it: the engine cache trusts no folder the group or others may write.
    mkdirSync(join(engineRootOf(root), "stackra-encore"), { recursive: true, mode: 0o700 });
    // One engine path (V6): the pinned, delivered copy from the user cache, never a program on PATH, telemetry off.
    vi.stubEnv("STACKRA_ENGINE_BINARY", undefined);
    expect(() => resolveTool("dev", member("service"), {})).toThrow(/stackra engine fetch/);
    const place = enginePlace();
    const binary = join(place.dir, ENGINE_CACHE_FILES.binary);
    mkdirSync(dirname(binary), { recursive: true, mode: 0o700 });
    writeFileSync(binary, "");
    writeFileSync(
      join(place.dir, ENGINE_CACHE_FILES.record),
      // The binary is empty here, so its recorded hash is the SHA-256 of no bytes.
      JSON.stringify({
        version: place.version,
        target: place.target,
        sha256: place.sha256,
        binarySha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      }),
    );
    expect(resolveTool("dev", member("service"), {})).toEqual({
      command: binary,
      // Never the runtime's dashboard in a browser on start (its default, `auto`, opens it).
      args: ["run", "--browser=never"],
      cwd: engineRootOf(root),
      env: { DISABLE_ENCORE_TELEMETRY: "1" },
      label: "the service runtime",
      filter: runtimeBannerFilter,
    });
  });

  it("serves a service on the dev facts' gateway port, so a lane above 0 gets its shifted port", () => {
    const workspace = root;
    writeFileSync(join(workspace, "pnpm-workspace.yaml"), "packages:\n  - services/*\n");
    const service = join(workspace, "services", "orders");
    mkdirSync(join(engineRootOf(service), "stackra-encore"), { recursive: true });
    mkdirSync(join(workspace, ".stackra", "dev"), { recursive: true });
    // The engine is the delivered one (V6); an absolute override stands in for the cache, so only the arguments count.
    vi.stubEnv("STACKRA_ENGINE_BINARY", "/opt/engine/bin/engine");
    // What `writeDevFacts(root, 1)` writes for a gateway on 4000 with `portStep: 10`.
    writeFileSync(
      join(workspace, ".stackra", "dev", "ports.json"),
      JSON.stringify({
        version: 1,
        environment: "dev",
        lane: 1,
        infra: { gateway: { port: 4010 } },
      }),
    );
    expect(resolveTool("dev", { root: service, layout: "service", targets: [] }, {}).args).toEqual([
      "run",
      "--browser=never",
      "--port=4010",
    ]);
    // Facts without a gateway leave the runtime's own default.
    writeFileSync(
      join(workspace, ".stackra", "dev", "ports.json"),
      '{ "version": 1, "infra": {} }',
    );
    expect(resolveTool("dev", { root: service, layout: "service", targets: [] }, {}).args).toEqual([
      "run",
      "--browser=never",
    ]);
  });

  it("serves a docs app not yet swept with Mintlify from src and refuses its other tasks", () => {
    expect(resolveTool("dev", member("docs"), {})).toEqual({
      command: "mint",
      args: ["dev"],
      cwd: join(root, "src"),
    });
    expect(() => resolveTool("typecheck", member("docs"), {})).toThrow(/Mintlify/);
  });

  it("runs Mintlify in the generated site of a docs app with docs.config.ts", () => {
    mkdirSync(join(root, "src", "config"), { recursive: true });
    writeFileSync(join(root, "src", "config", "docs.config.ts"), "");
    const site = join(root, ".stackra", "site");
    expect(resolveTool("dev", member("docs"), {})).toEqual({
      command: "mint",
      args: ["dev"],
      cwd: site,
    });
    writeFileSync(join(root, "runway.yaml"), "version: 3\nenvironments:\n  dev:\n    port: 3334\n");
    expect(resolveTool("dev", member("docs"), {}).args).toEqual(["dev", "--port", "3334"]);
    expect(resolveTool("build", member("docs"), {})).toEqual({
      command: "mint",
      args: ["validate"],
      cwd: site,
    });
    expect(resolveTool("lint", member("docs"), {})).toEqual({
      command: "mint",
      args: ["broken-links"],
      cwd: site,
    });
  });

  it("runs React Router in a generated Fumadocs site, once its dependencies are installed", () => {
    mkdirSync(join(root, "src", "config"), { recursive: true });
    writeFileSync(join(root, "src", "config", "docs.config.ts"), "");
    const site = join(root, ".stackra", "site");
    mkdirSync(site, { recursive: true });
    writeFileSync(join(site, "react-router.config.ts"), "");
    expect(() => resolveTool("dev", member("docs"), {})).toThrow("run `pnpm install` first");
    mkdirSync(join(root, "node_modules", "@react-router", "dev"), { recursive: true });
    writeFileSync(join(root, "runway.yaml"), "version: 3\nenvironments:\n  dev:\n    port: 3334\n");
    expect(resolveTool("dev", member("docs"), {})).toEqual({
      command: "react-router",
      args: ["dev", "--port", "3334"],
      cwd: site,
    });
    for (const task of ["build", "lint"] as const)
      expect(resolveTool(task, member("docs"), {})).toEqual({
        command: "react-router",
        args: ["build"],
        cwd: site,
      });
    expect(() => resolveTool("typecheck", member("docs"), {})).toThrow(/React Router/);
  });

  it("measures the unit tier against the coverage floor with --coverage, and refuses it for another tier", () => {
    generated("vitest.config.ts");
    expect(resolveTool("test", member("service"), { coverage: true })).toEqual({
      command: "vitest",
      args: ["run", "--config", ".stackra/vitest.config.ts", "--coverage"],
      cwd: root,
    });
    expect(resolveTool("test", member("package"), { coverage: false }).args).not.toContain(
      "--coverage",
    );
    generated("vitest.int.config.ts");
    expect(() => resolveTool("test", member("service"), { tier: "int", coverage: true })).toThrow(
      CliUsageError,
    );
  });

  it("runs the generated int config for a package or service, and refuses without it or in an app", () => {
    expect(() => resolveTool("test", member("service"), { tier: "int" })).toThrow(
      "no .stackra/vitest.int.config.ts",
    );
    generated("vitest.int.config.ts");
    expect(resolveTool("test", member("service"), { tier: "int" })).toEqual({
      command: "vitest",
      args: ["run", "--config", ".stackra/vitest.int.config.ts"],
      cwd: root,
    });
    expect(resolveTool("test", member("package"), { tier: "int" }).command).toBe("vitest");
    expect(() => resolveTool("test", member("app", ["web"]), { tier: "int" })).toThrow(
      "integration tests run in a package or a service",
    );
  });

  it("runs the generated contract config for a package or service, and refuses without it or in an app", () => {
    expect(() => resolveTool("test", member("package"), { tier: "contract" })).toThrow(
      "no .stackra/vitest.contract.config.ts, so the member has no `.contract.test.ts`",
    );
    generated("vitest.int.config.ts");
    expect(() => resolveTool("test", member("package"), { tier: "contract" })).toThrow(
      "no .stackra/vitest.contract.config.ts",
    );
    generated("vitest.contract.config.ts");
    expect(resolveTool("test", member("package"), { tier: "contract" })).toEqual({
      command: "vitest",
      args: ["run", "--config", ".stackra/vitest.contract.config.ts"],
      cwd: root,
    });
    expect(resolveTool("test", member("service"), { tier: "contract" }).args).toEqual([
      "run",
      "--config",
      ".stackra/vitest.contract.config.ts",
    ]);
    expect(() => resolveTool("test", member("app", ["web"]), { tier: "contract" })).toThrow(
      "contract tests run in a package or a service",
    );
  });
  it("runs a service's wiring suite: the engine's test run outside, Vitest with gen's config inside (STA-2838)", () => {
    expect(() => resolveTool("test", member("service"), { tier: "wiring" })).toThrow(
      "gen wrote no .stackra/vitest.wiring.config.ts",
    );
    // In the member it is not the engine's: gen writes the suite's config into the engine root (ADR 0091, 2026-12-09).
    generated("vitest.wiring.config.ts");
    expect(() => resolveTool("test", member("service"), { tier: "wiring" })).toThrow(
      "gen wrote no .stackra/vitest.wiring.config.ts",
    );
    const engine = engineRootOf(root);
    mkdirSync(join(engine, ".stackra"), { recursive: true });
    writeFileSync(join(engine, ".stackra", "vitest.wiring.config.ts"), "");
    // The delivered engine (V6); an absolute override stands in for the cache, so only the arguments count.
    vi.stubEnv("STACKRA_ENGINE_BINARY", "/opt/engine/bin/engine");
    expect(resolveTool("test", member("service"), { tier: "wiring" })).toEqual({
      command: "/opt/engine/bin/engine",
      args: ["test"],
      cwd: engine,
      env: { DISABLE_ENCORE_TELEMETRY: "1", STACKRA_TEST_TIER: "wiring" },
    });
    expect(resolveTool("test", member("service"), { tier: "wiring", engineTest: true })).toEqual({
      command: "vitest",
      args: ["run", "--config", ".stackra/vitest.wiring.config.ts"],
      cwd: root,
    });
    for (const layout of ["package", "app", "worker"] as const)
      expect(() => resolveTool("test", member(layout), { tier: "wiring" })).toThrow(
        "the wiring suite runs in a service",
      );
  });

  it("runs the generated load config for a package or service, and refuses without it or in an app (STA-317)", () => {
    expect(() => resolveTool("test", member("package"), { tier: "load" })).toThrow(
      "no .stackra/vitest.load.config.ts",
    );
    generated("vitest.load.config.ts");
    expect(resolveTool("test", member("package"), { tier: "load" })).toEqual({
      command: "vitest",
      args: ["run", "--config", ".stackra/vitest.load.config.ts"],
      cwd: root,
    });
    expect(resolveTool("test", member("service"), { tier: "load" }).command).toBe("vitest");
    expect(() => resolveTool("test", member("app", ["web"]), { tier: "load" })).toThrow(
      "load tests run in a package or a service",
    );
  });

  it("runs the generated worker tier config for a service or package (ADR 0542)", () => {
    expect(() => resolveTool("test", member("service"), { tier: "worker" })).toThrow(
      "no .stackra/vitest.worker.config.ts, so the member has no `.worker.test.ts`",
    );
    generated("vitest.worker.config.ts");
    expect(resolveTool("test", member("service"), { tier: "worker" })).toEqual({
      command: "vitest",
      args: ["run", "--config", ".stackra/vitest.worker.config.ts"],
      cwd: root,
    });
    expect(() => resolveTool("test", member("app", ["web"]), { tier: "worker" })).toThrow(
      "workerd tests run in a package or a service",
    );
  });

  it("builds a service sent to Workers from the exported build config, and names the export when it is missing", () => {
    mkdirSync(join(root, ".stackra", "entry"), { recursive: true });
    writeFileSync(join(root, ".stackra", "entry", "worker.ts"), "");
    expect(() => resolveTool("build", member("service"), {})).toThrow(
      "run `stackra runway workers:export --env <environment>` first",
    );
    mkdirSync(join(root, ".stackra", "worker"), { recursive: true });
    writeFileSync(join(root, ".stackra", "worker", "wrangler.jsonc"), "{}");
    expect(resolveTool("build", member("service"), {})).toEqual({
      command: "wrangler",
      args: [
        "deploy",
        "--dry-run",
        "--outdir",
        "dist/worker",
        "--config",
        ".stackra/worker/wrangler.jsonc",
      ],
      cwd: root,
    });
  });

  it("refuses an unknown target or tier as a usage error", () => {
    expect(() => resolveTool("dev", member("app", ["web"]), { target: "ios" })).toThrow(
      CliUsageError,
    );
    expect(() => resolveTool("dev", member("package"), { target: "web" })).toThrow(CliUsageError);
    expect(() => resolveTool("test", member("package"), { tier: "soak" })).toThrow(CliUsageError);
    expect(() => resolveTool("test", member("package"), { tier: "soak" })).toThrow(
      "unknown tier: soak (expected unit, int, contract, load, worker, e2e or wiring)",
    );
  });

  it("refuses a task no tool serves with a plain error", () => {
    const refusals: [
      Parameters<typeof resolveTool>[0],
      Member,
      { target?: string; tier?: string },
    ][] = [
      ["dev", member("package"), {}],
      ["build", member("service"), {}],
      ["start", member("app", ["ios"]), {}],
      ["dev", member("app", ["web", "desktop"]), { target: "desktop" }],
      ["test", member("package"), { tier: "e2e" }],
      ["dev", member("app"), {}],
    ];
    for (const [task, subject, options] of refusals) {
      let thrown: unknown;
      try {
        resolveTool(task, subject, options);
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(Error);
      expect(thrown).not.toBeInstanceOf(CliUsageError);
      expect((thrown as Error).message).toContain(`stackra ${task} has no tool`);
    }
  });
});
