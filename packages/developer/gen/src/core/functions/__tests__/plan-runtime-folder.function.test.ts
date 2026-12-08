/**
 * Stackra file contract:
 * Purpose: unit tests of `planRuntimeFolder`, the experimental `.stackra/runtime/` planner (STA-3269): two members
 *          that both use `#modules/*` each get their own copy and their own import targets (questionnaire X4 check 1);
 *          a generated engine file's `../../.stackra/entry/server` and a sibling member's topic path are rewritten
 *          between the copies; each copy keeps its line count and ends with a line-for-line source map to the real
 *          file (Z check 2); packages are links, never an install (Z check 1); and each refusal (an unresolved import,
 *          a package in two folders, a missing engine package, an inexact engine version, a service name two members
 *          write) stops the plan.
 * Boundary: test only; pure, in-memory members.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (amendment of 2026-12-05, the runtime-folder spike).
 */
import { describe, expect, it } from "@stackra/testing";

import { planRuntimeFolder } from "#core/functions/plan-runtime-folder.function";
import type { RuntimeMember } from "#core/types/runtime-member.type";

/**
 * Two folders up, kept out of the literal `from "…"` strings so the repository's import check (ADR 0233), which
 * cannot tell a test's sample text from a real import, does not read these samples as imports.
 */
const UP2 = "../../";

/** The shared `imports` map both members declare, as a created service does. */
const IMPORTS = {
  "#modules/*": ["./src/modules/*.ts"],
  "#stackra/*": ["./.stackra/gen/*.ts"],
} as const;

/** The engine package as one pnpm install resolves it for both members. */
const ENGINE = { "encore.dev": "node_modules/.pnpm/encore.dev@1.58.10/node_modules/encore.dev" };

/** A member with the given extra files and packages. */
function member(
  root: string,
  files: Record<string, string>,
  packages: Record<string, string> = {},
): RuntimeMember {
  return {
    root,
    imports: IMPORTS,
    packages: { ...ENGINE, ...packages },
    files: new Map(Object.entries(files)),
  };
}

/** The two-service shape of the spike fixture, reduced to the imports under test. */
const catalogue = member("services/catalogue", {
  "src/modules/shared/name.ts": 'export const memberName = "catalogue";\n',
  ".stackra/entry/server.ts":
    'import { registered } from "#stackra/registrations";\nexport const app = { registered };\n',
  ".stackra/gen/registrations.ts": "export const registered = [];\n",
  "stackra-encore/catalogue/events.ts":
    'import { Topic } from "encore.dev/pubsub";\nexport const t = new Topic("t", {});\n',
  "stackra-encore/catalogue/api.ts": `import { app } from "${UP2}.stackra/entry/server";\nimport { memberName } from "#modules/shared/name";\n`,
});
const channels = member(
  "services/channels",
  {
    "src/modules/shared/name.ts": 'export const memberName = "channels";\n',
    "stackra-encore/channels/subscriptions.ts": `import { memberName } from "#modules/shared/name";\nimport { t } from "${UP2}../catalogue/stackra-encore/catalogue/events";\n`,
  },
  { kleur: "node_modules/.pnpm/kleur@4.1.5/node_modules/kleur" },
);

/** The content of one planned file, without its source map line. */
function body(plan: ReturnType<typeof planRuntimeFolder>, path: string): string {
  const file = plan.files.find((candidate) => candidate.path === path);
  if (file === undefined) throw new Error(`no planned file ${path}`);
  return file.content.replace(/\/\/# sourceMappingURL=.*\n$/, "");
}

describe("planRuntimeFolder", () => {
  const plan = planRuntimeFolder([catalogue, channels], "1.58.10");

  it("plans one engine app with an empty id and the exact engine pin, and no refusal", () => {
    expect(plan.errors).toEqual([]);
    expect(JSON.parse(body(plan, "encore.app"))).toEqual({ id: "", lang: "typescript" });
    expect(JSON.parse(body(plan, "package.json")).dependencies).toEqual({
      "encore.dev": "1.58.10",
    });
    // The engine's own generated folder is the only path: no member alias is one (STA-3273).
    expect(JSON.parse(body(plan, "tsconfig.json")).compilerOptions.paths).toEqual({
      "~encore/*": ["./encore.gen/*"],
    });
  });

  it("gives each member's #modules import its own copy", () => {
    expect(body(plan, "services/catalogue/api.ts")).toContain(
      `from "${UP2}src/catalogue/src/modules/shared/name"`,
    );
    expect(body(plan, "services/channels/subscriptions.ts")).toContain(
      `from "${UP2}src/channels/src/modules/shared/name"`,
    );
  });

  it("rewrites the entry import into the renamed _stackra copy and a sibling's topic between service folders", () => {
    expect(body(plan, "services/catalogue/api.ts")).toContain(
      `from "${UP2}src/catalogue/_stackra/entry/server"`,
    );
    expect(body(plan, "src/catalogue/_stackra/entry/server.ts")).toContain(
      'from "../gen/registrations"',
    );
    expect(body(plan, "services/channels/subscriptions.ts")).toContain(
      'from "../catalogue/events"',
    );
  });

  it("keeps each copy's lines and maps them line for line to the real file", () => {
    const copy = plan.files.find((file) => file.path === "services/catalogue/api.ts");
    const comment = copy?.content.match(/base64,(.*)\n$/)?.[1] ?? "";
    const map = JSON.parse(atob(comment)) as { sources: string[]; mappings: string };
    expect(map.sources).toEqual(["../../../../services/catalogue/stackra-encore/catalogue/api.ts"]);
    expect(map.mappings).toBe("AAAA;AACA");
    expect(plan.sources["services/catalogue/api.ts"]).toBe(
      "services/catalogue/stackra-encore/catalogue/api.ts",
    );
  });

  it("links each package once instead of installing", () => {
    expect(plan.links).toEqual([
      { path: "node_modules/encore.dev", target: ENGINE["encore.dev"] },
      { path: "node_modules/kleur", target: "node_modules/.pnpm/kleur@4.1.5/node_modules/kleur" },
    ]);
  });

  it("refuses an import it cannot resolve, a package in two folders and a service two members write", () => {
    const broken = member(
      "services/broken",
      {
        "stackra-encore/catalogue/api.ts": 'import { x } from "#modules/missing";\n',
      },
      { kleur: "node_modules/.pnpm/kleur@4.1.4/node_modules/kleur" },
    );
    const codes = planRuntimeFolder([catalogue, channels, broken], "1.58.10").errors.map(
      (error) => error.code,
    );
    expect(codes).toEqual(
      expect.arrayContaining([
        "runtime_import_unresolved",
        "runtime_package_conflict",
        "runtime_service_name_taken",
      ]),
    );
  });

  it("refuses an inexact engine version and a run with no engine package", () => {
    const bare: RuntimeMember = { ...catalogue, packages: {} };
    const codes = planRuntimeFolder([bare], "^1.58.10").errors.map((error) => error.code);
    expect(codes).toEqual(["runtime_engine_version_inexact", "runtime_engine_package_missing"]);
  });
});
