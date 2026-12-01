/**
 * Stackra file contract:
 * Purpose: unit tests of `checkStage`: a feature spec that holds at Tasked passes; each broken rule (folder key, issue key, status, history line, ticks, a Draft's warnings, a small spec's design) is a problem, as Figentra Flow 0.11.0 reported it.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0502; ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { SPEC_RULE_SETS } from "#core/constants/spec-rule-sets.constant";
import { checkStage } from "#core/functions/check-stage.function";
import { keyScheme } from "#core/functions/key-scheme.function";

const keys = keyScheme({ kind: "linear", team: "STA", branchPrefix: "figentra" });
const rules = SPEC_RULE_SETS.stackra;

const IMPACT = [
  "Apps touched",
  "Services touched",
  "Packages touched",
  "Cross-service events",
  "Tenancy and data",
  "Secrets",
  "ADR needed",
  "New dependencies",
  "Deploy modes",
  "Licence tier",
  "Docs to update",
  "Lane",
  "Change risk",
]
  .map((f) => `- **${f}**: none`)
  .join("\n");

/** A feature spec at `status`, with its history up to Tasked. */
const spec = (status = "Tasked", extra = ""): string => `# Feature Specification: export

**Status**: ${status}

**Tier**: feature

**Approver**: owner

**Linear**: STA-12

**Clarifications status**: complete

### Sources

- ADR 0502

## Impact

${IMPACT}

## Acceptance criteria

- **AC-001**: WHEN an export runs THE service SHALL write one row per invoice.

## Status history

- 2026-11-10 → Clarified
- 2026-11-11 → Planned — Approved by owner 2026-11-11
- 2026-11-12 → Tasked
${extra}`;

const DESIGN = [
  "Architecture overview",
  "Components and responsibilities",
  "Files and folders",
  "Data models and migrations",
  "Contracts",
  "Error handling",
  "Security and tenancy",
  "Testing strategy",
  "Rollout",
];

const PLAN = `# Plan

## Constitution Check

| Law | Result | Note |
| --- | ------ | ---- |
| Boundaries | PASS | none |

## Deploy modes

| Mode | Behaviour |
| ---- | --------- |
| SaaS | same |
| On-prem | same |
| Air-gapped | same |

${DESIGN.map((d) =>
  d === "Components and responsibilities"
    ? `## ${d}\n\nOne component.\n\n### exporter\n\n\`\`\`text\nsrc/\n└── export.ts\n\`\`\`\n\n\`\`\`ts\nexport function run(): void;\n\`\`\`\n`
    : `## ${d}\n\nnone\n`,
).join("\n")}`;

const TASKS = "- [x] T001 the exporter in `src/export.ts` — covers: AC-001 — route: spec-task\n";

const context = (over: Record<string, unknown> = {}) => ({
  files: ["spec.md", "plan.md", "tasks.md"],
  plan: PLAN,
  tasks: TASKS,
  known: new Set(["spec-task"]),
  keys,
  rules,
  ...over,
});

describe("checkStage", () => {
  it("passes a feature spec that holds at Tasked", () => {
    expect(checkStage("sta-12-export", spec(), context())).toEqual([]);
  });

  it("refuses a folder that is not <key>-<slug> and an unknown status", () => {
    expect(checkStage("export", spec(), context())).toEqual([
      "folder `export` is not `<key>-<slug>` (ADR 0120 D1)",
    ]);
    expect(checkStage("sta-12-export", spec("Shipped"), context())[0]).toMatch(
      /is not one of draft/,
    );
  });

  it("names a spec key that is not the folder's", () => {
    expect(checkStage("sta-13-export", spec(), context())).toContain(
      "the spec's key STA-12 does not match the folder key STA-13",
    );
  });

  it("needs the status history line and, at Implementing, a ticked task", () => {
    const problems = checkStage(
      "sta-12-export",
      spec("Implementing"),
      context({ tasks: TASKS.replace("[x]", "[ ]") }),
    );
    expect(problems).toContain('`## Status history` has no "→ Implementing" line');
    expect(problems).toContain("status implementing, but no task is ticked");
  });

  it("needs plan.md and tasks.md at Tasked", () => {
    const problems = checkStage("sta-12-export", spec(), context({ files: ["spec.md"] }));
    expect(problems).toContain("status tasked needs plan.md");
    expect(problems).toContain("status tasked needs tasks.md");
  });

  it("reports an unticked task at Done", () => {
    const problems = checkStage(
      "sta-12-export",
      spec("Done", "- 2026-11-13 → Implementing\n- 2026-11-14 → Done\n"),
      context({
        tasks: `${TASKS}- [ ] T002 docs in \`src/export.ts\` — covers: AC-001 — route: spec-task\n`,
      }),
    );
    expect(problems).toEqual(["status done, but T002 are unticked"]);
  });

  it("only warns a Draft spec, at approval", () => {
    const warnings: string[] = [];
    const draft = spec("Draft").replace("**Clarifications status**: complete", "");
    expect(
      checkStage("sta-12-export", draft, context({ warn: (w: string) => warnings.push(w) })),
    ).toEqual([]);
    expect(warnings).toContain(
      "at approval: `**Clarifications status**` is not `complete` (run /flow-clarify)",
    );
  });

  it("holds a small spec's design and tasks in spec.md", () => {
    const small = spec().replace("**Tier**: feature", "**Tier**: small");
    expect(checkStage("sta-12-export", small, context())).toEqual([
      "status tasked needs a `## Design` section in a small spec",
      "status tasked needs a `## Tasks` section in a small spec",
    ]);
  });

  it("skips an abandoned spec", () => {
    expect(checkStage("sta-12-export", "**Status**: Abandoned", context())).toEqual([]);
  });
});
