/**
 * Stackra file contract:
 * Purpose: hold the launch files to their contract: one `surface-<key>` per root runway surface (`ops` left out) on
 *          4173 plus its place, built then served by `stackra preview serve`; one configuration per app or Worker
 *          member with a runway dev port (Metro's for mobile), its imports built first and a Worker itself too;
 *          services and members without a port left out, except the app's API: a services-only app with a dev
 *          gateway port gets exactly one `<project>-api` server, and an app with surfaces gains it (A24); VS Code's `dev: …` tasks beside the hand-written ones; gen
 *          writes once, in the formatter's exact layout, and then finds the files current; a hand edit, a port two
 *          servers share and an unparseable tasks file are findings.
 * Boundary: writes fixture repositories into temp directories; reads nothing of this checkout.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (tests live in tests folders); ADR 0295 (amendment of 2026-11-03); STA-2081;
 *                     STA-2877 plan item A24.
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { formatJson } from "@stackra/gen";
import { test } from "@stackra/testing";

import { LAUNCH_FILE } from "#node/launch-config/constants/launch-file.constant";
import { VSCODE_TASKS_FILE } from "#node/launch-config/constants/vscode-tasks-file.constant";
import { launchConfigFindings } from "#node/launch-config/functions/launch-config-findings.function";
import { readLaunchInputs } from "#node/launch-config/functions/read-launch-inputs.function";
import { renderLaunchConfig } from "#node/launch-config/functions/render-launch-config.function";
import { writeLaunchFiles } from "#node/launch-config/functions/write-launch-files.function";

const write = (root: string, path: string, text: string): void => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};

const appRunway = (dev: string): string =>
  `$schema: "@stackra/runway/schema/app.json"\nversion: 3\nenvironments:\n  dev:\n${dev}`;

/** A product: two surfaces and ops, docs, mobile, a static Worker, a service and an app without a port. */
function repository(): string {
  const root = mkdtempSync(join(tmpdir(), "launch-config-"));
  write(
    root,
    "runway.yaml",
    "version: 3\nsurfaces:\n  landing:\n    shell: figentra/landing@1\n  console:\n    shell: figentra/console@1\n  ops:\n    contributes: {}\n",
  );
  const member = (dir: string, name: string, runway?: string): void => {
    write(root, `${dir}/package.json`, JSON.stringify({ name }));
    if (runway !== undefined) write(root, `${dir}/runway.yaml`, runway);
  };
  member("apps/docs", "@acme/docs", appRunway("    port: 3333\n"));
  member("apps/mobile", "@acme/mobile", appRunway("    mobile:\n      metroPort: 8081\n"));
  member("apps/console", "@acme/console");
  member("workers/static", "@acme/worker-static", appRunway("    port: 8787\n"));
  write(root, "workers/static/wrangler.jsonc", "{}\n");
  member(
    "services/notes",
    "@acme/service-notes",
    "version: 3\nenvironments:\n  dev:\n    port: 4000\n",
  );
  write(
    root,
    VSCODE_TASKS_FILE,
    '// Hand-written tasks.\n{\n  "version": "2.0.0",\n  "tasks": [{ "label": "verify", "command": "pnpm verify" }]\n}\n',
  );
  return root;
}

test("surfaces come first on stable ports, then members by name with their build step", () => {
  const { configurations } = renderLaunchConfig(readLaunchInputs(repository()));
  assert.deepEqual(
    configurations.map(({ name, port }) => [name, port]),
    [
      ["surface-landing", 4173],
      ["surface-console", 4174],
      ["docs", 3333],
      ["mobile", 8081],
      ["worker-static", 8787],
    ],
  );
  assert.deepEqual(configurations[0]?.runtimeArgs, [
    "-c",
    "pnpm exec stackra build --product --surfaces-only && exec pnpm exec stackra preview serve --surface landing --port 4173",
  ]);
  assert.match(
    String(configurations[2]?.runtimeArgs[1]),
    /--filter=@acme\/docs\^\.\.\. && exec pnpm --filter @acme\/docs run dev$/,
  );
  assert.match(
    String(configurations[4]?.runtimeArgs[1]),
    /--filter=@acme\/worker-static\.\.\. && /,
  );
});

/** A services-only app as `stackra create` makes it: a root runway with a dev gateway port and one service. */
function servicesOnly(): string {
  const root = mkdtempSync(join(tmpdir(), "launch-config-api-"));
  write(
    root,
    "runway.yaml",
    "version: 3\nproject: shop\nproduct:\n  key: shop\nenvironments:\n  dev:\n    infra:\n      gateway:\n        port: 4000\n        dashboard: 9400\n",
  );
  write(root, "services/example/package.json", JSON.stringify({ name: "@shop/service-example" }));
  write(root, "services/example/runway.yaml", "version: 3\nenvironments: {}\n");
  return root;
}

test("a services-only app gets exactly one server: its API on the dev gateway port (A24)", () => {
  const root = servicesOnly();
  assert.deepEqual(renderLaunchConfig(readLaunchInputs(root)), {
    version: "0.0.1",
    configurations: [
      {
        name: "shop-api",
        runtimeExecutable: "sh",
        runtimeArgs: ["-c", "exec pnpm run dev"],
        port: 4000,
      },
    ],
  });
  // VS Code's task runs the same command, and gen then finds both files current.
  writeLaunchFiles(root, false);
  const tasks = JSON.parse(
    readFileSync(join(root, VSCODE_TASKS_FILE), "utf8").split("\n").slice(1).join("\n"),
  ) as { tasks: { label: string; command: string }[] };
  assert.deepEqual(
    tasks.tasks.map(({ label, command }) => [label, command]),
    [["dev: shop-api", "exec pnpm run dev"]],
  );
  assert.deepEqual(launchConfigFindings(root), []);
  // Without a service, or without a gateway port, there is no API to start.
  const empty = mkdtempSync(join(tmpdir(), "launch-config-none-"));
  write(empty, "runway.yaml", readFileSync(join(root, "runway.yaml"), "utf8"));
  assert.deepEqual(renderLaunchConfig(readLaunchInputs(empty)).configurations, []);
});

test("gen writes both files in the formatter's layout, so a fresh app's format check passes", () => {
  const root = servicesOnly();
  writeLaunchFiles(root, false);
  // Byte for byte what `oxfmt` (printWidth 100) leaves: the short `runtimeArgs` array on one line. The gate's created
  // app failed `stackra check` when gen wrote it with `JSON.stringify(_, null, 2)`, one item per line (STA-3274).
  assert.equal(
    readFileSync(join(root, LAUNCH_FILE), "utf8"),
    [
      "{",
      '  "version": "0.0.1",',
      '  "configurations": [',
      "    {",
      '      "name": "shop-api",',
      '      "runtimeExecutable": "sh",',
      '      "runtimeArgs": ["-c", "exec pnpm run dev"],',
      '      "port": 4000',
      "    }",
      "  ]",
      "}",
      "",
    ].join("\n"),
  );
  // The tasks file is gen's `formatJson` of its document too, behind the header comments, with one final newline.
  const tasks = readFileSync(join(root, VSCODE_TASKS_FILE), "utf8");
  const [header = "", ...body] = tasks.split("\n");
  assert.ok(header.startsWith("//"));
  assert.equal(body.join("\n"), formatJson(JSON.parse(body.join("\n"))));
});

test("an app with surfaces keeps them and gains its API between them and the members (A24)", () => {
  const root = repository();
  write(
    root,
    "runway.yaml",
    `${readFileSync(join(root, "runway.yaml"), "utf8")}project: acme-platform\nenvironments:\n  dev:\n    infra:\n      gateway:\n        port: 4000\n`,
  );
  assert.deepEqual(
    renderLaunchConfig(readLaunchInputs(root)).configurations.map(({ name, port }) => [name, port]),
    [
      ["surface-landing", 4173],
      ["surface-console", 4174],
      ["acme-platform-api", 4000],
      ["docs", 3333],
      ["mobile", 8081],
      ["worker-static", 8787],
    ],
  );
});

test("core builds its own CLI before a surface", () => {
  const root = repository();
  write(root, "packages/developer/cli/package.json", JSON.stringify({ name: "@stackra/cli" }));
  const [landing] = renderLaunchConfig(readLaunchInputs(root)).configurations;
  assert.match(
    String(landing?.runtimeArgs[1]),
    /^pnpm turbo run build --output-logs=errors-only --filter=@stackra\/cli\.\.\. && node packages\/developer\/cli\/dist\/stackra\.mjs build/,
  );
});

test("gen writes both files once, keeps the hand-written tasks, and then finds them current", () => {
  const root = repository();
  assert.deepEqual(
    writeLaunchFiles(root, false).map(({ status }) => status),
    ["written", "written"],
  );
  const tasks = readFileSync(join(root, VSCODE_TASKS_FILE), "utf8");
  assert.ok(tasks.startsWith("// Hand-written tasks.\n"));
  const labels = (
    JSON.parse(tasks.split("\n").slice(1).join("\n")) as { tasks: { label: string }[] }
  ).tasks.map(({ label }) => label);
  assert.deepEqual(labels, [
    "verify",
    "dev: surface-landing",
    "dev: surface-console",
    "dev: docs",
    "dev: mobile",
    "dev: worker-static",
  ]);
  assert.deepEqual(
    writeLaunchFiles(root, false).map(({ status }) => status),
    ["current", "current"],
  );
  assert.deepEqual(launchConfigFindings(root), []);
});

test("a hand edit is a finding, and --check writes nothing", () => {
  const root = repository();
  writeLaunchFiles(root, false);
  write(root, LAUNCH_FILE, '{ "version": "0.0.1", "configurations": [] }\n');
  assert.deepEqual(
    launchConfigFindings(root).map(({ dir }) => dir),
    [LAUNCH_FILE],
  );
  assert.equal(
    readFileSync(join(root, LAUNCH_FILE), "utf8"),
    '{ "version": "0.0.1", "configurations": [] }\n',
  );
});

test("an unparseable tasks file is stale and left alone", () => {
  const root = repository();
  write(root, VSCODE_TASKS_FILE, "{ not json\n");
  assert.deepEqual(
    writeLaunchFiles(root, false).map(({ file, status }) => [file, status]),
    [
      [LAUNCH_FILE, "written"],
      [VSCODE_TASKS_FILE, "stale"],
    ],
  );
  assert.equal(readFileSync(join(root, VSCODE_TASKS_FILE), "utf8"), "{ not json\n");
});

test("two servers on one port are a finding", () => {
  const root = repository();
  write(root, "apps/docs/runway.yaml", appRunway("    port: 8787\n"));
  writeLaunchFiles(root, false);
  assert.deepEqual(
    launchConfigFindings(root).map(({ text }) => text),
    ["docs and worker-static both listen on port 8787: give one another dev port in its runway"],
  );
});
