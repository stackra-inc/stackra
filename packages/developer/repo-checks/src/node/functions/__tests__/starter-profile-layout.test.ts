/**
 * Stackra file contract:
 * Purpose: the layout and JSON-config rules of `stackra validate --repository` on the root of each starter profile a
 *          new app is created from (`minimal`, `internal`, `full`): none of them may give a finding, so a created app
 *          passes with no edit (loop 1 amendment, items A19 and A61). The root entries and JSON files below are those
 *          of each profile laid out from the template at `20a177a` (the starter's own `profileFiles` and overlays),
 *          plus the `pnpm-lock.yaml` the install writes.
 * Boundary: test only; writes small repositories under the OS temp directory (one empty file per listed path).
 * Runtime: node (vitest)
 * Governing contract: ADR 0526 (decision 4); ADR 0515 (decisions 3, 5 and 6, the starter profiles); ADR 0022 (test
 *                     placement); the owner's ruling of 2026-12-04 that Flow and the spec gate are retired.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { checkJsonConfigs } from "#node/functions/check-json-configs.function";
import { layoutFindings } from "#node/functions/layout-findings.function";

/** The root files and folders every profile writes (folders as one file inside, enough for the root entry). */
const SHARED = [
  ".agents/hooks/guard.mjs",
  ".claude/settings.json",
  ".claude/launch.json",
  ".commitlintrc.yaml",
  ".editorconfig",
  ".gitattributes",
  ".github/workflows/ci.yml",
  ".gitignore",
  ".gitleaks.toml",
  ".markdownlint.yaml",
  ".mcp.yaml",
  ".npmrc",
  ".oxfmtrc.jsonc",
  ".oxlintrc.jsonc",
  ".vscode/settings.json",
  ".vscode/extensions.json",
  ".vscode/launch.json",
  ".vscode/tasks.json",
  "AGENTS.md",
  "CLAUDE.md",
  "README.md",
  "assets/README.md",
  "cspell.config.yaml",
  "knip.jsonc",
  "lefthook.yml",
  "mise.toml",
  "osv-scanner.toml",
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "renovate.json5",
  "runway.yaml",
  "services/example/package.json",
  "services/example/stackra.manifest.json",
  "services/example/tsconfig.json",
  "services/example/openapi.json",
  "turbo.jsonc",
];

/** What `internal` adds: Figentra's own setup (policies, OpenCode, the GitHub ruleset, the lock of manifests). */
const INTERNAL = [
  ...SHARED,
  ".github/rulesets/main.json",
  ".opencode/plugins/guard/index.ts",
  "CONTRIBUTING.md",
  "SECURITY.md",
  "opencode.jsonc",
  "stackra.lock.yaml",
];

/** The three profiles; `full` is the whole template with its docs, packages, licence and changesets. */
const PROFILES: Readonly<Record<string, readonly string[]>> = {
  minimal: SHARED,
  internal: INTERNAL,
  full: [
    ...INTERNAL,
    ".changeset/config.json",
    "LICENSE",
    "NOTICE",
    "assets/landing/index.json",
    "docs/README.md",
    "packages/application/example/package.json",
    "packages/application/example/stackra.manifest.json",
    "packages/application/example/tsconfig.json",
  ],
};

/** The members every profile's pnpm-workspace.yaml declares. */
const WORKSPACE = "packages:\n  - packages/*/*\n  - services/*\n";

/** The text of the files the layout rule reads; every other file is empty. */
const TEXT: Readonly<Record<string, string>> = {
  "pnpm-workspace.yaml": WORKSPACE,
  // The rule reads package.json `stackra.layout`; a created app declares nothing there.
  "package.json": "{}",
};

/** A repository root holding `files`. */
const layOut = (files: readonly string[]): string => {
  const root = mkdtempSync(join(tmpdir(), "starter-profile-"));
  for (const path of files) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), TEXT[path] ?? "");
  }
  return root;
};

describe("a created app of each starter profile", () => {
  for (const [profile, files] of Object.entries(PROFILES)) {
    // No .agents/agents.yaml, no flow.config.json and (but in `full`) no docs/: the layout rule must still pass.
    it(`passes the layout rule (${profile})`, () => {
      expect(layoutFindings({ root: layOut(files), files }).map((f) => f.text)).toEqual([]);
    });

    it(`passes the JSON-config rule (${profile})`, () => {
      expect(checkJsonConfigs(files)).toEqual([]);
    });
  }
});
