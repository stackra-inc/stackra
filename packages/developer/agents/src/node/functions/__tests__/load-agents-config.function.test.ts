/**
 * Stackra file contract:
 * Purpose: unit tests of `loadAgentsConfig` and `specDir`: the configuration's key scheme, rule set, folders, task
 *          types, placeholders and vague words; the neutral defaults without a file; an invalid file refused; the spec
 *          folder of a branch, a key or a slug.
 * Boundary: test only; writes small repositories under the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0502; ADR 0120; ADR 0022 (test placement); STA-2941.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { SPEC_RULE_SETS } from "#core/constants/spec-rule-sets.constant";
import { AgentsConfigError } from "#node/errors/agents-config.error";
import { loadAgentsConfig } from "#node/functions/load-agents-config.function";
import { specDir } from "#node/functions/spec-dir.function";

const repository = (files: Readonly<Record<string, string>>): string => {
  const root = mkdtempSync(join(tmpdir(), "agents-config-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
};

describe("loadAgentsConfig", () => {
  it("resolves the configuration and its companion files", () => {
    const config = loadAgentsConfig(
      repository({
        ".agents/agents.yaml":
          "template: stackra\ntracker:\n  kind: linear\n  team: STA\nspecs:\n  rules: stackra\n  bugsDir: bugs\n",
        ".agents/routing.yaml": "tasks:\n  spec-task:\n    model: x\n",
        ".agents/templates/spec-template.md": "# [FEATURE NAME]\n- [ ] T001\n",
        ".agents/quality-words.yaml": "words:\n  - word: fast\n    example: within 200 ms\n",
      }),
    );
    expect(config.keys.folderKey("sta-1-x")).toBe("sta-1");
    expect(config.rules).toEqual(SPEC_RULE_SETS.stackra);
    expect([config.specsDir, config.bugsDir]).toEqual([".agents/specs", "bugs"]);
    expect([...config.known]).toEqual(["spec-task"]);
    expect([...config.marks]).toEqual(["[FEATURE NAME]"]);
    expect(config.words).toEqual(["fast"]);
  });

  it("defaults to any key and the neutral rules without a file", () => {
    const config = loadAgentsConfig(repository({}));
    expect(config.rules).toEqual(SPEC_RULE_SETS.neutral);
    expect(config.keys.folderKey("os-2-x")).toBe("os-2");
    expect(config.bugsDir).toBe(".agents/specs/bugs");
  });

  it("refuses an invalid file", () => {
    expect(() =>
      loadAgentsConfig(repository({ ".agents/agents.yaml": "specs:\n  rules: loose\n" })),
    ).toThrow(AgentsConfigError);
    expect(() =>
      loadAgentsConfig(repository({ ".agents/agents.yaml": "tracker:\n  kind: linear\n" })),
    ).toThrow(/a linear tracker names its team/);
    expect(() => loadAgentsConfig(repository({ ".agents/agents.yaml": "a: [\n" }))).toThrow(
      /^\.agents\/agents\.yaml: /,
    );
    expect(() =>
      loadAgentsConfig(repository({ ".agents/quality-words.yaml": "words: 3\n" })),
    ).toThrow(/`words` must be a list/);
  });
});

describe("specDir", () => {
  const root = repository({
    ".agents/agents.yaml": "tracker:\n  kind: linear\n  team: STA\n",
    ".agents/specs/sta-1-export/spec.md": "x",
    ".agents/specs/sta-2-a/spec.md": "x",
    ".agents/specs/sta-2-b/spec.md": "x",
  });

  it("finds a key's folder or names a new one", () => {
    expect(specDir({ root, branch: "figentra/sta-1-anything" })).toEqual({
      dir: ".agents/specs/sta-1-export",
    });
    expect(specDir({ root, key: "STA-3", slug: "new" })).toEqual({
      dir: ".agents/specs/sta-3-new",
    });
    expect(specDir({ root, key: "3" })).toEqual({
      error: "no folder for STA-3 yet",
      fix: "--slug <kebab-case short name>",
    });
    expect(specDir({ root, branch: "figentra/sta-2-x" })).toEqual({
      error: "several folders for STA-2: sta-2-a, sta-2-b",
    });
  });

  it("falls back to the folder named for a keyless branch", () => {
    expect(specDir({ root, branch: "feature/export" })).toEqual({
      dir: ".agents/specs/sta-1-export",
    });
    expect(specDir({ root, branch: "feature/none" })).toEqual({
      error: "no issue key in branch `feature/none` and no spec folder named for its slug",
      fix: "--key <key>",
    });
  });
});
