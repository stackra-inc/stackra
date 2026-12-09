/**
 * Stackra file contract:
 * Purpose: unit tests of `toolCommand`: its usage lists the task's options; in a member it runs gen first (not for
 *          lint, not without `stackra.config.ts`) and stops on a refusal; a package with no entry and no tsdown config
 *          has nothing to build; at the workspace root it fans out through
 *          `turbo run <task>` (`test:int`, `test:e2e` and `test:contract` for those tiers; `test:contract` has no `TASKS`
 *          entry, so it is a plain `turbo run`; `test:load` one member at a time), printing the command and passing the
 *          words after `--` on
 *          (A45), with turbo from the root's own `node_modules/.bin` and no app override of a member task or of `start`
 *          (review H1, M4), and refuses `--target`; a Fumadocs docs site's `lint` builds
 *          the site and then fails on a broken link, naming the page (STA-2026); a service's `dev` gets the dev compose's
 *          variables with the dev-secrets file's values over them, and no placeholder AWS keys when the run has an AWS
 *          credential of its own, the dev-secrets file's included (STA-2664); `dev` in a service hands Encore the dev
 *          sign-in (the dev issuer's public key and `STACKRA_ENVIRONMENT=dev`), never the private key, and nothing when
 *          the developer runs under another environment or in an app (STA-2795), whose declared value the runtime then
 *          inherits unchanged (plan item V7: the generated boot seeds only under dev); a service's `dev` delivers the
 *          pinned engine first and runs it, and refuses an app pinned to another engine version before anything starts
 *          (V6, R16, loop 1 step 8). A service's dev run passes the runtime's output through its banner filter, and
 *          `--verbose` or `STACKRA_VERBOSE=1` starts it unfiltered; a root `dev --verbose` hands `STACKRA_VERBOSE=1`
 *          to turbo; the usage shows the flag without a value (A48). `--tier wiring` (STA-2838) delivers the pinned
 *          engine and starts its test run with the tier in `STACKRA_TEST_TIER`, and the `stackra test` that run starts
 *          reads it there and runs the generated suite without generating again; the variable is refused outside the
 *          test run and in a run that would start a second one, a test run that exits 0 without the suite having
 *          started fails, the outer run has `encore.app` local-only with gen's file back afterwards, and the root fans
 *          out to `turbo run test:wiring`. The engine runs in the service's engine root outside the source tree
 *          (`engineRootOf`, ADR 0091 amendment of 2026-12-09), and `dev` and the wiring tier generate with it.
 * Boundary: test only; `runGen`, `runProcess`, `deliverEngine` and `engineRun` are replaced by fakes, so nothing is
 *           generated, downloaded or started.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0295 (decision 5); the task vocabulary rule; STA-2664 (item 6); STA-2795;
 *                     plan item A48 (2026-12-04 amendment, step C); STA-3916.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { DEV_ISSUER } from "@stackra/app";
import { engineRootOf } from "@stackra/runway/node";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { deliverEngine } from "#node/engine/functions/deliver-engine.function";
import { EngineVersionMismatchError } from "#node/engine/errors/engine-version-mismatch.error";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { captureIo } from "#node/functions/capture-io.function";
import { runGen } from "#node/functions/run-gen.function";
import { runProcess } from "#node/functions/run-process.function";
import { toolCommand } from "#node/functions/tool-command.function";
import type { CliContext } from "#node/types/cli-context.type";

vi.mock("#node/functions/run-gen.function", () => ({ runGen: vi.fn() }));
vi.mock("#node/functions/run-process.function", () => ({ runProcess: vi.fn() }));
// The delivered engine: nothing is downloaded, and the engine process is the cache's binary with telemetry off.
// `vi.hoisted`: the mock factories run before this file's own constants exist.
const { ENGINE } = vi.hoisted(() => ({
  ENGINE: "/home/dev/.cache/stackra/engine/1.58.10/engine/bin/encore",
}));
vi.mock("#node/engine/functions/deliver-engine.function", () => ({ deliverEngine: vi.fn() }));
vi.mock("#node/engine/functions/engine-run.function", () => ({
  engineRun: (args: readonly string[], cwd: string) => ({
    command: ENGINE,
    args,
    cwd,
    env: { DISABLE_ENCORE_TELEMETRY: "1" },
  }),
}));

const gen = vi.mocked(runGen);
const spawn = vi.mocked(runProcess);

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-cli-"));
  // Engine roots go under the test's folder, never the user's cache.
  vi.stubEnv("STACKRA_ENGINE_CACHE", join(root, "engine-cache"));
  gen.mockReset().mockResolvedValue(true);
  spawn.mockReset().mockResolvedValue(0);
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(root, { recursive: true, force: true });
});

const context = (values: CliContext["values"] = {}): CliContext => ({
  cwd: root,
  io: captureIo().io,
  values,
  positionals: [],
  rest: [],
  cli: async () => 0,
});

const pkg = () =>
  writeFileSync(join(root, "stackra.config.ts"), "export default definePackage({});\n");

/** The engine root of the service at `root` (`engineRootOf`, under the test folder's engine cache). */
const engine = () => engineRootOf(root);

/** A service of a workspace whose engine tree gen wrote, in its engine root outside the member. */
const engineService = (member: string) => {
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - services/*\n");
  mkdirSync(join(engineRootOf(member), "stackra-encore"), { recursive: true });
};

/**
 * A service gen wrote the wiring tier for, in its engine root, with the variables of the engine's test run cleared.
 * The engine root holds the member's `stackra.config.ts` as the engine tree links it, so a run there reads the member.
 */
const wiringService = () => {
  writeFileSync(join(root, "stackra.config.ts"), "export default defineService({});\n");
  mkdirSync(join(engine(), ".stackra"), { recursive: true });
  writeFileSync(join(engine(), ".stackra", "vitest.wiring.config.ts"), "");
  writeFileSync(join(engine(), "stackra.config.ts"), "export default defineService({});\n");
  for (const name of [
    "STACKRA_TEST_TIER",
    "ENCORE_RUNTIME_CONFIG",
    "ENCORE_RUNTIME_CONFIG_PATH",
    "ENCORE_APP_META",
    "ENCORE_APP_META_PATH",
  ])
    vi.stubEnv(name, "");
};

/** The marker the inner wiring run writes, in the engine root. */
const marker = () => join(engine(), ".stackra", "encore-wiring.ran");

/** Installs a stand-in `tool` in the workspace root's `node_modules/.bin`, where a root task looks for it (M4). */
const rootBin = (tool: string) => {
  mkdirSync(join(root, "node_modules", ".bin"), { recursive: true });
  writeFileSync(join(root, "node_modules", ".bin", tool), "#!/bin/sh\n");
};

describe("toolCommand", () => {
  it("names the task and lists its options in the usage", () => {
    const test = toolCommand("test", "Run the tests");
    expect(test.name).toBe("test");
    expect(test.summary).toBe("Run the tests");
    expect(test.usage).toBe("stackra test [--tier <tier>] [--target <target>] [--coverage]");
    expect(toolCommand("lint", "Lint").usage).toBe("stackra lint");
    expect(toolCommand("dev", "Serve").usage).toBe("stackra dev [--target <target>] [--verbose]");
  });

  it("filters a service's dev output unless --verbose or STACKRA_VERBOSE=1 asks for the raw output", async () => {
    const service = join(root, "services", "orders");
    mkdirSync(service, { recursive: true });
    engineService(service);
    writeFileSync(join(service, "stackra.config.ts"), "export default defineService({});\n");
    vi.stubEnv("STACKRA_VERBOSE", undefined);
    try {
      await toolCommand("dev", "Serve").run({ ...context(), cwd: service });
      expect(spawn.mock.calls[0]?.[0]).toMatchObject({
        label: "the service runtime",
        filter: expect.any(Function),
      });
      await toolCommand("dev", "Serve").run({ ...context({ verbose: true }), cwd: service });
      expect(spawn.mock.calls[1]?.[0]).not.toHaveProperty("filter");
      vi.stubEnv("STACKRA_VERBOSE", "1");
      await toolCommand("dev", "Serve").run({ ...context(), cwd: service });
      expect(spawn.mock.calls[2]?.[0]).not.toHaveProperty("filter");
      // The label stays: only the output filter goes.
      expect(spawn.mock.calls[2]?.[0]).toHaveProperty("label", "the service runtime");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("hands --verbose to the member runs of a root dev through turbo", async () => {
    writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - services/*\n");
    await toolCommand("dev", "Serve").run(context({ verbose: true }));
    expect(spawn).toHaveBeenLastCalledWith(
      { command: "turbo", args: ["run", "dev"], cwd: root, env: { STACKRA_VERBOSE: "1" } },
      expect.anything(),
    );
  });

  it("generates, then starts the member's tool", async () => {
    pkg();
    writeFileSync(join(root, "tsdown.config.ts"), "export default {};\n");
    expect(await toolCommand("build", "Build").run(context())).toBe(0);
    expect(gen).toHaveBeenCalledWith(root, { base: root }, expect.anything());
    expect(spawn).toHaveBeenCalledWith(
      { command: "tsdown", args: [], cwd: root },
      expect.anything(),
    );
  });

  it("builds nothing in a package gen wrote no entry for", async () => {
    pkg();
    const { io, output } = captureIo();
    expect(await toolCommand("build", "Build").run({ ...context(), io })).toBe(0);
    expect(gen).toHaveBeenCalled();
    expect(spawn).not.toHaveBeenCalled();
    expect(output()).toContain("nothing to build");
  });

  it("builds nothing in a service: the service runtime builds it at deploy", async () => {
    writeFileSync(join(root, "stackra.config.ts"), "export default defineService({});\n");
    const { io, output } = captureIo();
    expect(await toolCommand("build", "Build").run({ ...context(), io })).toBe(0);
    expect(spawn).not.toHaveBeenCalled();
    expect(output()).toContain("the service runtime builds a service at deploy");
  });

  it("stops before the tool when gen refuses", async () => {
    pkg();
    gen.mockResolvedValue(false);
    expect(await toolCommand("typecheck", "Typecheck").run(context())).toBe(1);
    expect(spawn).not.toHaveBeenCalled();
  });

  it("does not generate for lint or a member without stackra.config.ts", async () => {
    pkg();
    await toolCommand("lint", "Lint").run(context());
    rmSync(join(root, "stackra.config.ts"));
    await toolCommand("test", "Test").run(context());
    expect(gen).not.toHaveBeenCalled();
    expect(spawn).toHaveBeenCalledTimes(2);
  });

  it("delivers the pinned engine before a service's dev run, and refuses an app pinned to another one", async () => {
    const service = join(root, "services", "notes");
    mkdirSync(service, { recursive: true });
    engineService(service);
    writeFileSync(join(service, "stackra.config.ts"), "export default defineService({});\n");
    vi.mocked(deliverEngine).mockReset().mockResolvedValue({
      binary: ENGINE,
      version: "1.58.10",
      source: "cache",
    });
    expect(await toolCommand("dev", "Serve").run({ ...context(), cwd: service })).toBe(0);
    expect(deliverEngine).toHaveBeenCalledTimes(1);
    // The delivered engine, with quiet dev's flag that keeps its dashboard out of the browser (A48).
    expect(spawn.mock.calls[0]?.[0]).toMatchObject({
      command: ENGINE,
      args: ["run", "--browser=never"],
    });

    spawn.mockClear();
    writeFileSync(join(root, "package.json"), JSON.stringify({ stackra: { encore: "1.58.8" } }));
    await expect(toolCommand("dev", "Serve").run({ ...context(), cwd: service })).rejects.toThrow(
      EngineVersionMismatchError,
    );
    expect(spawn).not.toHaveBeenCalled();
  });

  it("hands a service's dev run the dev sign-in and STACKRA_ENVIRONMENT=dev unless one is declared (STA-2795, V7)", async () => {
    const service = join(root, "services", "notes");
    mkdirSync(service, { recursive: true });
    engineService(service);
    writeFileSync(join(service, "stackra.config.ts"), "export default defineService({});\n");
    vi.stubEnv("STACKRA_ENVIRONMENT", undefined);
    try {
      expect(await toolCommand("dev", "Serve").run({ ...context(), cwd: service })).toBe(0);
      const env = spawn.mock.calls[0]?.[0].env ?? {};
      expect(env["STACKRA_ENVIRONMENT"]).toBe("dev");
      const keys = JSON.parse(env[DEV_ISSUER.keysVariable] ?? "{}") as { keys: JsonWebKey[] };
      expect(keys.keys).toHaveLength(1);
      expect(keys.keys[0]).not.toHaveProperty("d");
      // under another environment the service gets no dev keys, so it boots as configured
      vi.stubEnv("STACKRA_ENVIRONMENT", "staging");
      await toolCommand("dev", "Serve").run({ ...context(), cwd: service });
      expect(spawn.mock.calls[1]?.[0].env ?? {}).not.toHaveProperty(DEV_ISSUER.keysVariable);
      // A declared environment is never overridden: the run adds no STACKRA_ENVIRONMENT, so the runtime inherits the
      // developer's own value, and the generated boot seeds only when it is dev (plan item V7).
      expect(spawn.mock.calls[1]?.[0].env ?? {}).not.toHaveProperty("STACKRA_ENVIRONMENT");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("gives a service's dev run the dev compose's variables, the dev-secrets file's values over them", async () => {
    const member = join(root, "services", "orders");
    mkdirSync(member, { recursive: true });
    engineService(member);
    mkdirSync(join(root, ".stackra", "dev"), { recursive: true });
    writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - services/*\n");
    writeFileSync(
      join(root, "runway.yaml"),
      `version: 3\nproject: acme\nenvironments:\n  dev:\n    infra:\n      valkey: { image: "valkey/valkey:8.1@sha256:${"a".repeat(64)}", port: 6379 }\n`,
    );
    writeFileSync(join(root, ".stackra", "dev", "infra.json"), '{ "lane": 0, "optIn": [] }');
    writeFileSync(
      join(root, ".stackra", "dev-secrets.json"),
      // A dev value cannot switch the engine's telemetry back on: the engine's own variables win.
      '{ "CACHE_VALKEY_URL": "redis://127.0.0.1:7000", "DISABLE_ENCORE_TELEMETRY": "0" }',
    );
    writeFileSync(join(member, "stackra.config.ts"), "export default defineService({});\n");
    writeFileSync(
      join(member, "stackra.manifest.json"),
      JSON.stringify({
        env: [
          { name: "CACHE_VALKEY_URL", kind: "secret", required: false },
          { name: "DISABLE_ENCORE_TELEMETRY", kind: "secret", required: false },
        ],
      }),
    );
    expect(await toolCommand("dev", "Dev").run({ ...context(), cwd: member })).toBe(0);
    expect(spawn).toHaveBeenCalledWith(
      expect.objectContaining({
        command: ENGINE,
        env: expect.objectContaining({
          DISABLE_ENCORE_TELEMETRY: "1",
          CACHE_VALKEY_URL: "redis://127.0.0.1:7000",
          LOCKING_VALKEY_URL: "redis://127.0.0.1:6379",
        }),
      }),
      expect.anything(),
    );
  });

  it("gives no placeholder AWS keys to a dev run whose dev-secrets file names an AWS profile", async () => {
    const member = join(root, "services", "orders");
    mkdirSync(member, { recursive: true });
    engineService(member);
    mkdirSync(join(root, ".stackra", "dev"), { recursive: true });
    mkdirSync(join(root, "home"));
    vi.stubEnv("HOME", join(root, "home"));
    for (const name of ["AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_PROFILE"])
      vi.stubEnv(name, undefined);
    writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - services/*\n");
    writeFileSync(
      join(root, "runway.yaml"),
      `version: 3\nproject: acme\nenvironments:\n  dev:\n    infra:\n      seaweedfs: { image: "chrislusf/seaweedfs:4.45@sha256:${"a".repeat(64)}", port: 8333 }\n`,
    );
    writeFileSync(join(root, ".stackra", "dev", "infra.json"), '{ "lane": 0, "optIn": [] }');
    writeFileSync(join(root, ".stackra", "dev-secrets.json"), '{ "AWS_PROFILE": "dev" }');
    writeFileSync(join(member, "stackra.config.ts"), "export default defineService({});\n");
    writeFileSync(
      join(member, "stackra.manifest.json"),
      JSON.stringify({ env: [{ name: "AWS_PROFILE", kind: "secret", required: false }] }),
    );
    try {
      expect(await toolCommand("dev", "Dev").run({ ...context(), cwd: member })).toBe(0);
    } finally {
      vi.unstubAllEnvs();
    }
    const env: Readonly<Record<string, string | undefined>> = spawn.mock.calls[0]?.[0].env ?? {};
    expect(env["AWS_ENDPOINT_URL_S3"]).toBe("http://127.0.0.1:8333");
    expect(env["AWS_PROFILE"]).toBe("dev");
    expect(env).not.toHaveProperty("AWS_ACCESS_KEY_ID");
    expect(env).not.toHaveProperty("AWS_SECRET_ACCESS_KEY");
  });

  it("returns the tool's exit code", async () => {
    spawn.mockResolvedValue(7);
    expect(await toolCommand("lint", "Lint").run(context())).toBe(7);
  });

  it("builds a Fumadocs docs site for lint, then names each broken link", async () => {
    mkdirSync(join(root, "src", "config"), { recursive: true });
    writeFileSync(join(root, "src", "config", "docs.config.ts"), "");
    mkdirSync(join(root, "node_modules", "@react-router", "dev"), { recursive: true });
    const site = join(root, ".stackra", "site");
    mkdirSync(join(site, "build", "client"), { recursive: true });
    writeFileSync(join(site, "react-router.config.ts"), "");
    writeFileSync(join(site, "build", "client", "index.html"), '<a href="/gone">Gone</a>');
    const { io, output } = captureIo();
    expect(await toolCommand("lint", "Lint").run({ ...context(), io })).toBe(1);
    expect(gen).toHaveBeenCalled();
    expect(spawn).toHaveBeenCalledTimes(1);
    expect(spawn).toHaveBeenCalledWith(
      { command: "react-router", args: ["build"], cwd: site },
      expect.anything(),
    );
    expect(output()).toContain("/: /gone (no page or file)");
    writeFileSync(join(site, "build", "client", "index.html"), '<a href="/">Home</a>');
    expect(await toolCommand("lint", "Lint").run(context())).toBe(0);
  });

  it("prints the root command and passes the words after -- on (A45)", async () => {
    writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - apps/*\n");
    rootBin("turbo");
    const { io, output } = captureIo();
    await toolCommand("test", "Test").run({ ...context(), io, rest: ["--filter=api"] });
    expect(spawn).toHaveBeenLastCalledWith(
      {
        command: join(root, "node_modules", ".bin", "turbo"),
        args: ["run", "test", "--filter=api"],
        cwd: root,
        binsUpTo: root,
      },
      io,
    );
    expect(output()).toBe("$ turbo run test --filter=api\n");
  });

  it("ignores an app's override of a member task and of start at the root (review H1)", async () => {
    writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - apps/*\n");
    writeFileSync(
      join(root, "package.json"),
      JSON.stringify({ stackra: { tasks: { lint: ["sh", "-c", "exit 0"], start: ["evil"] } } }),
    );
    rootBin("turbo");
    await toolCommand("lint", "Lint").run(context());
    expect(spawn).toHaveBeenLastCalledWith(
      expect.objectContaining({
        command: join(root, "node_modules", ".bin", "turbo"),
        args: ["run", "lint"],
      }),
      expect.anything(),
    );
    await toolCommand("start", "Start").run(context());
    expect(spawn).toHaveBeenLastCalledWith(
      { command: "turbo", args: ["run", "start"], cwd: root },
      expect.anything(),
    );
  });

  it("delivers the engine and starts its test run for a service's wiring tier, and runs the suite inside without generating (STA-2838)", async () => {
    wiringService();
    vi.mocked(deliverEngine).mockClear();
    // The engine's test run runs the inner `stackra test`, which marks the suite as started.
    spawn.mockImplementation(async () => {
      writeFileSync(marker(), "");
      return 0;
    });
    expect(await toolCommand("test", "Test").run(context({ tier: "wiring" }))).toBe(0);
    expect(gen).toHaveBeenCalledTimes(1);
    // The wiring tier generates with the engine tree (ADR 0091, amendment of 2026-12-09).
    expect(gen.mock.calls[0]?.[1]).toMatchObject({ engine: true });
    expect(deliverEngine).toHaveBeenCalledTimes(1);
    expect(spawn).toHaveBeenLastCalledWith(
      {
        command: ENGINE,
        args: ["test"],
        cwd: engine(),
        env: { DISABLE_ENCORE_TELEMETRY: "1", STACKRA_TEST_TIER: "wiring" },
      },
      expect.anything(),
    );
    // What the test run starts: the member's `test` script, with the tier and the runtime configuration.
    vi.stubEnv("STACKRA_TEST_TIER", "wiring");
    vi.stubEnv("ENCORE_RUNTIME_CONFIG", "from-the-engine");
    rmSync(marker());
    spawn.mockReset().mockResolvedValue(0);
    // The test run's working folder is the engine root.
    expect(await toolCommand("test", "Test").run({ ...context(), cwd: engine() })).toBe(0);
    expect(gen).toHaveBeenCalledTimes(1);
    expect(deliverEngine).toHaveBeenCalledTimes(1);
    expect(existsSync(marker())).toBe(true);
    expect(spawn).toHaveBeenLastCalledWith(
      {
        command: "vitest",
        args: ["run", "--config", ".stackra/vitest.wiring.config.ts"],
        cwd: engine(),
      },
      expect.anything(),
    );
    // The tier on the command line wins over the variable.
    await toolCommand("test", "Test").run(context({ tier: "unit" }));
    expect(spawn).toHaveBeenLastCalledWith(
      { command: "vitest", args: ["run"], cwd: root },
      expect.anything(),
    );
  });

  it("refuses a tier from STACKRA_TEST_TIER outside the engine's test run, so it never starts another one (STA-2838)", async () => {
    wiringService();
    vi.stubEnv("STACKRA_TEST_TIER", "wiring");
    await expect(toolCommand("test", "Test").run(context())).rejects.toThrow(
      "STACKRA_TEST_TIER=wiring is set, but this is not the test command of the engine's test run",
    );
    expect(spawn).not.toHaveBeenCalled();
    expect(gen).not.toHaveBeenCalled();
    // A run that carries the variable never starts a second test run, even when --tier names the tier.
    await expect(toolCommand("test", "Test").run(context({ tier: "wiring" }))).rejects.toThrow(
      "STACKRA_TEST_TIER is already set",
    );
    expect(spawn).not.toHaveBeenCalled();
    expect(gen).not.toHaveBeenCalled();
  });

  it("runs the outer test run local-only, then puts gen's encore.app back (STA-2838)", async () => {
    wiringService();
    const generated = `${JSON.stringify({ id: "acme-platform", lang: "typescript" }, null, 2)}\n`;
    writeFileSync(join(engine(), "encore.app"), generated);
    let during: unknown;
    spawn.mockImplementation(async () => {
      during = JSON.parse(readFileSync(join(engine(), "encore.app"), "utf8"));
      writeFileSync(marker(), "");
      return 0;
    });
    expect(await toolCommand("test", "Test").run(context({ tier: "wiring" }))).toBe(0);
    expect(during).toEqual({ id: "", lang: "typescript" });
    expect(readFileSync(join(engine(), "encore.app"), "utf8")).toBe(generated);
  });

  it("fails a test run that exits 0 without the wiring suite having started (STA-2838)", async () => {
    wiringService();
    // A stale marker from an earlier run does not count: the outer run removes it first.
    writeFileSync(marker(), "");
    const { io, output } = captureIo();
    expect(await toolCommand("test", "Test").run({ ...context({ tier: "wiring" }), io })).toBe(1);
    expect(spawn).toHaveBeenCalledWith(
      expect.objectContaining({ command: ENGINE, args: ["test"] }),
      expect.anything(),
    );
    expect(output()).toContain(
      "the engine's test run exited 0, but the wiring suite never started",
    );
    // The test run's own failure is passed through as it is.
    spawn.mockResolvedValue(3);
    expect(await toolCommand("test", "Test").run(context({ tier: "wiring" }))).toBe(3);
  });

  it("fans out through turbo at the workspace root", async () => {
    writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - apps/*\n");
    rootBin("turbo");
    const turbo = join(root, "node_modules", ".bin", "turbo");
    await toolCommand("build", "Build").run(context());
    expect(spawn).toHaveBeenLastCalledWith(
      { command: turbo, args: ["run", "build"], cwd: root, binsUpTo: root },
      expect.anything(),
    );
    await toolCommand("test", "Test").run(context({ tier: "e2e" }));
    expect(spawn).toHaveBeenLastCalledWith(
      { command: turbo, args: ["run", "test:e2e"], cwd: root, binsUpTo: root },
      expect.anything(),
    );
    // `int` at the root is the `test:int` task, as `stackra test:int` runs it (F-04).
    await toolCommand("test", "Test").run(context({ tier: "int" }));
    expect(spawn).toHaveBeenLastCalledWith(
      { command: turbo, args: ["run", "test:int"], cwd: root, binsUpTo: root },
      expect.anything(),
    );
    await toolCommand("test", "Test").run(context({ tier: "contract" }));
    expect(spawn).toHaveBeenLastCalledWith(
      { command: "turbo", args: ["run", "test:contract"], cwd: root },
      expect.anything(),
    );
    await toolCommand("test", "Test").run(context({ tier: "unit" }));
    expect(spawn).toHaveBeenLastCalledWith(
      { command: turbo, args: ["run", "test"], cwd: root, binsUpTo: root },
      expect.anything(),
    );
    // `test:coverage` is a TASKS entry (ADR 0182 floors), so it runs the root's turbo like `test`; `test:contract`
    // has none and keeps the plain fan-out above.
    await toolCommand("test", "Test").run(context({ coverage: true }));
    expect(spawn).toHaveBeenLastCalledWith(
      { command: turbo, args: ["run", "test:coverage"], cwd: root, binsUpTo: root },
      expect.anything(),
    );
    await expect(
      toolCommand("test", "Test").run(context({ coverage: true, tier: "e2e" })),
    ).rejects.toThrow(CliUsageError);
    // The wiring tier has no `TASKS` entry, so it keeps the plain fan-out (STA-2838).
    await toolCommand("test", "Test").run(context({ tier: "wiring" }));
    expect(spawn).toHaveBeenLastCalledWith(
      { command: "turbo", args: ["run", "test:wiring"], cwd: root },
      expect.anything(),
    );
    await expect(toolCommand("dev", "Dev").run(context({ target: "ios" }))).rejects.toThrow(
      CliUsageError,
    );
    await toolCommand("test", "Test").run(context({ tier: "load" }));
    expect(spawn).toHaveBeenLastCalledWith(
      { command: "turbo", args: ["run", "test:load", "--concurrency=1"], cwd: root },
      expect.anything(),
    );
    await expect(toolCommand("test", "Test").run(context({ tier: "soak" }))).rejects.toThrow(
      CliUsageError,
    );
    // `worker` is one member's Miniflare run with no turbo task behind it, so the root refuses it.
    await expect(toolCommand("test", "Test").run(context({ tier: "worker" }))).rejects.toThrow(
      CliUsageError,
    );
    expect(gen).not.toHaveBeenCalled();
  });
});
