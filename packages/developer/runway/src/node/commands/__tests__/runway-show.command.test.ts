/**
 * Stackra file contract:
 * Purpose: unit tests of `runway show` (plan item A42, recommendation 3; A55 option 4; the owner's direction and
 *          the engine key ruling of 2026-12-04): `--resolved` on the template's minimal root prints every value with
 *          its source and the built-in `compose` preset, byte for byte, and never the retired engine app key (one
 *          line counts it, as written too); a root with no environment shows all four with Runway's defaults; a
 *          short root shows the built-in dev values and a deployed environment's preset destination; `--member`
 *          shows a minimal service with what it inherits; `--json` gives `{ path, value, source }` rows; `--diff`
 *          lists the keys written with the default value and the must-have and recommended keys still without one,
 *          and refuses a member; without `--resolved` the file is shown as written; an unknown member and an invalid
 *          root fail.
 * Boundary: test only; builds repositories in a temporary folder from the template fixtures; nothing is written to
 *           them and no network is reached.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0296; ADR 0173 (names only); plan A42, A55.
 */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { describe, expect, it } from "@stackra/testing";

import { withoutEngineBlock } from "#core/functions/__tests__/fixtures/without-engine-block.fixture";
import { RunwayShowCommand } from "#node/commands/runway-show.command";

/** A template fixture's text, as shipped (the core fixtures folder holds the template's files at 20a177a). */
const shippedFixture = (name: string): string =>
  readFileSync(
    new URL(`../../../core/functions/__tests__/fixtures/${name}.fixture.yaml`, import.meta.url),
    "utf8",
  );

/** A template fixture's text without the engine block, as an app upgraded to 0.34.0 has it. */
const fixture = (name: string): string => withoutEngineBlock(shippedFixture(name));

/** A repository with `root` as its root runway and the template's example service. */
function repository(root: string): string {
  const folder = mkdtempSync(join(tmpdir(), "runway-show-"));
  const files: Record<string, string> = {
    "pnpm-workspace.yaml": "packages:\n  - services/*\n",
    "runway.yaml": root,
    "services/example/runway.yaml": fixture("template-service-runway"),
  };
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), text);
  }
  return folder;
}

/** Runs `runway show` with `argv` in `cwd`. */
const show = (cwd: string, ...argv: string[]) =>
  runCommandForTest([RunwayShowCommand], ["show", ...argv], { cwd, requireCommand: true });

/** The header `--resolved` prints over a view with the built-in preset. */
const RESOLVED_HEADER = (file: string) => [
  `# ${file}, resolved: Runway's built-in defaults, then the hosting preset, then the file.`,
  "# Hosting preset: compose (built-in).",
  "# Each value ends with its source: built-in, preset, root or member. Names only, never a secret value.",
];

describe("runway show", () => {
  it("prints the template's minimal root resolved, every value with its source", async () => {
    const run = await show(repository(fixture("template-minimal-root-runway")), "--resolved");
    expect(run.stderr).toBe("");
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(
      [
        ...RESOLVED_HEADER("runway.yaml"),
        '$schema: "@stackra/runway/schema/root.json" # root',
        "version: 3 # root",
        "project: acme-platform # root",
        "product:",
        "  key: acme # root",
        "environments:",
        "  dev:",
        "    infra:",
        "      gateway:",
        "        port: 4000 # root",
        "        dashboard: 9400 # root",
        "    lanes:",
        "      portStep: 100 # root",
        "hosting: compose # built-in",
        "",
      ].join("\n"),
    );
  });

  it("refuses the root as the template still ships it, naming the removed engine block", async () => {
    const run = await show(
      repository(shippedFixture("template-minimal-root-runway")),
      "--resolved",
    );
    expect(run.exitCode).not.toBe(0);
    expect(run.stderr).toContain("runway_engine_block_removed");
    expect(run.stderr).toContain("providers.encore");
    expect(run.stdout).not.toContain("app:");
  });

  it("gives a root that names no environment all four with Runway's defaults", async () => {
    const run = await show(
      repository("version: 3\nproject: shop\nenvironments: {}\n"),
      "--resolved",
    );
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toContain(
      [
        "  preview:",
        "    destinations:",
        "      services: compose # preset",
        "    tier: staging # built-in",
        "    deploy:",
        // Quoted where a YAML reader could misread a plain word (`on`) or a leading digit (`7d`).
        '      "on": pull-request # built-in',
        '    ttl: "7d" # built-in',
        "    data: synthetic # built-in",
        "  staging:",
      ].join("\n"),
    );
    expect(run.stdout).toContain(
      [
        "  production:",
        "    destinations:",
        "      services: compose # preset",
        "    tier: launch # built-in",
      ].join("\n"),
    );
  });

  it("marks what a short root leaves to Runway: the dev values and the preset destination", async () => {
    const root = [
      "version: 3",
      "project: shop",
      "environments:",
      "  dev: {}",
      "  staging:",
      "    region: me",
      "",
    ];
    const run = await show(repository(root.join("\n")), "--resolved");
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toContain("hosting: compose # built-in");
    expect(run.stdout).toContain("        port: 4000 # built-in");
    expect(run.stdout).toContain("      portStep: 100 # built-in");
    expect(run.stdout).toContain(
      [
        "  staging:",
        "    region: me # root",
        "    destinations:",
        "      services: compose # preset",
      ].join("\n"),
    );
    expect(run.stdout).not.toContain("encore-cloud");
  });

  it("shows a minimal service member with what it inherits from the root", async () => {
    const root = [
      "version: 3",
      "project: shop",
      "environments:",
      "  staging:",
      "    defaults:",
      "      service:",
      "        database:",
      "          poolBudget: 20",
      "",
    ];
    const run = await show(repository(root.join("\n")), "--resolved", "--member", "example");
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(
      [
        ...RESOLVED_HEADER("services/example/runway.yaml"),
        "version: 3 # member",
        "environments:",
        "  staging:",
        "    destination: compose # preset",
        "    database:",
        "      poolBudget: 20 # root",
        "",
      ].join("\n"),
    );
  });

  it("gives path, value and source rows as the --json data", async () => {
    const run = await show(
      repository(fixture("template-minimal-root-runway")),
      "--resolved",
      "--member",
      "services/example",
      "--json",
    );
    expect(run.exitCode).toBe(0);
    expect((run.json as { data: unknown }).data).toEqual({
      file: "services/example/runway.yaml",
      resolved: true,
      hosting: { preset: "compose", source: "built-in" },
      value: { version: 3, environments: {} },
      entries: [
        { path: ["version"], value: 3, source: "member" },
        { path: ["environments"], value: {}, source: "member" },
      ],
    });
  });

  it("shows the file as written without --resolved", async () => {
    const run = await show(repository("version: 3\nproject: shop\nenvironments: {}\n"));
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(
      [
        "# runway.yaml, as written.",
        "# Each value ends with its source: built-in, preset, root or member. Names only, never a secret value.",
        "version: 3 # root",
        "project: shop # root",
        "environments: {} # root",
        "",
      ].join("\n"),
    );
  });

  it("lists with --diff the keys written with the default value and those still without one", async () => {
    const run = await show(
      repository(fixture("written-defaults-root-runway")),
      "--resolved",
      "--diff",
    );
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(
      [
        "# runway.yaml compared with Runway's defaults.",
        "Written with the default value (kept on purpose, or removable):",
        '  hosting: "compose"',
        "  environments.dev.infra.gateway.port: 4000",
        "  environments.dev.infra.gateway.dashboard: 9400",
        "  environments.dev.lanes.portStep: 100",
        '  environments.preview.destinations.services: "compose"',
        '  environments.staging.destinations.services: "compose"',
        '  environments.production.destinations.services: "compose"',
        '  environments.preview.tier: "staging"',
        '  environments.staging.tier: "staging"',
        '  environments.production.tier: "launch"',
        '  environments.preview.deploy.on: "pull-request"',
        '  environments.staging.deploy.on: "merge-to-main"',
        '  environments.production.deploy.on: "promote"',
        '  environments.preview.ttl: "7d"',
        '  environments.preview.data: "synthetic"',
        "Must have, no value yet:",
        "  (none)",
        "Recommended, no value yet:",
        "  environments.staging.region",
        "  environments.production.region",
        "  environments.preview.domains.zone",
        "  environments.staging.domains.zone",
        "  environments.production.domains.zone",
        "",
      ].join("\n"),
    );
    // An environment that writes its own destinations without `services` has no services destination at all.
    const own = [
      "version: 3",
      "project: docs",
      "environments:",
      "  production:",
      "    destinations:",
      "      docs: cloudflare-workers",
      "",
    ];
    const json = await show(repository(own.join("\n")), "--diff", "--json");
    expect(
      (json.json as { data: { diff: { missing: unknown[] } } }).data.diff.missing,
    ).toContainEqual({
      path: ["environments", "production", "destinations", "services"],
      level: "must",
    });
  });

  it("refuses --diff with a member", async () => {
    const run = await show(
      repository("version: 3\nproject: shop\nenvironments: {}\n"),
      "--diff",
      "--member",
      "example",
    );
    expect(run.exitCode).not.toBe(0);
    expect(run.stderr).toContain("drop --member");
  });

  it("names a missing root runway and refuses a member path outside the member roots", async () => {
    const empty = mkdtempSync(join(tmpdir(), "runway-show-"));
    writeFileSync(join(empty, "pnpm-workspace.yaml"), "packages: []\n");
    const missing = await show(empty, "--resolved");
    expect(missing.exitCode).not.toBe(0);
    expect(missing.stderr).toContain("No runway.yaml in");
    expect(missing.stderr).not.toContain("ENOENT");
    const folder = repository("version: 3\nproject: shop\nenvironments: {}\n");
    for (const member of ["../x", "services/../../x", "lib/x", ".."]) {
      const run = await show(folder, "--member", member);
      expect(run.exitCode).not.toBe(0);
      expect(run.stderr).toContain("is not a member");
    }
  });

  it("fails on an unknown member and on a root Runway refuses", async () => {
    const unknown = await show(
      repository("version: 3\nproject: shop\nenvironments: {}\n"),
      "--member",
      "nope",
    );
    expect(unknown.exitCode).not.toBe(0);
    expect(unknown.stderr).toContain("No member runway for nope");
    const invalid = await show(
      repository("version: 2\nproject: shop\nenvironments: {}\n"),
      "--resolved",
    );
    expect(invalid.exitCode).not.toBe(0);
  });
});
