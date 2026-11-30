/**
 * Stackra file contract:
 * Purpose: unit tests of `readMemberFacts`: the member key from the folder, package facts, the layout from the
 *          `define*` call, an app's area and target codes, and a missing package.json refused.
 * Boundary: test only; writes small fixtures under `.cache/`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (2026-10-23 item 14); ADR 0295 (decision 1).
 */
import { describe, expect, it } from "@stackra/testing";

import { readMemberFacts } from "#node/functions/read-member-facts.function";
import { writeFixtureMember } from "#node/__tests__/fixtures/write-fixture-member";

/** The `encoreEndpoints` read from a service whose `defineService` argument is `config`. */
function written(config: string): unknown {
  return readMemberFacts(
    writeFixtureMember("shop", {
      "stackra.config.ts": `import { defineService } from "@stackra/contracts";\nexport default defineService(${config});\n`,
    }),
  ).encoreEndpoints;
}

describe("readMemberFacts", () => {
  it("reads a package", () => {
    const root = writeFixtureMember("loyalty-kit", {
      "package.json": JSON.stringify({
        name: "@acme/loyalty-kit",
        version: "0.4.0",
        dependencies: { "@stackra/contracts": "workspace:*" },
      }),
    });
    expect(readMemberFacts(root)).toEqual({
      root,
      member: "loyalty_kit",
      package: "@acme/loyalty-kit",
      version: "0.4.0",
      layout: "package",
      dependencies: ["@stackra/contracts"],
      runtimeDependencies: ["@stackra/contracts"],
      stackraSpecifier: "workspace:*",
    });
  });

  it("reads an app's top-level area and targets, not a tool section's", () => {
    const root = writeFixtureMember("web", {
      "stackra.config.ts": [
        'import { ApiArea, defineApp, Target } from "@stackra/contracts";',
        "export default defineApp({ vite: { targets: [Target.Desktop] }, targets: [Target.Web, Target.Ios], area: ApiArea.App });",
        "",
      ].join("\n"),
    });
    expect(readMemberFacts(root)).toMatchObject({
      member: "web",
      layout: "app",
      kind: "app",
      area: "app",
      targets: ["web", "ios"],
    });
  });

  it("reads a service and refuses a folder without package.json", () => {
    const root = writeFixtureMember("commerce", {
      "stackra.config.ts":
        'import { defineService } from "@stackra/contracts";\nexport default defineService({});\n',
    });
    expect(readMemberFacts(root).layout).toBe("service");
    expect(() => readMemberFacts(`${root}/src`)).toThrow(/no package.json/);
  });

  it("reads a service's encore.endpoints: the mode's case code and the actor as written (STA-2934)", () => {
    const root = writeFixtureMember("shop", {
      "stackra.config.ts": [
        'import { defineService, EncoreEndpointMode } from "@stackra/contracts";',
        "export default defineService({",
        "  encore: {",
        "    endpoints: {",
        "      mode: EncoreEndpointMode.Typed,",
        '      actor: { from: "#node/functions/actor-of-auth-data.function", name: "actorOfAuthData" },',
        "    },",
        "  },",
        "});",
        "",
      ].join("\n"),
    });
    expect(readMemberFacts(root).encoreEndpoints).toEqual({
      mode: "typed",
      actor: { from: "#node/functions/actor-of-auth-data.function", name: "actorOfAuthData" },
    });
  });

  it("records a tsconfig that maps ~encore/* to Encore's encore.gen, for a typed service's generated import", () => {
    const config = [
      'import { defineService, EncoreEndpointMode } from "@stackra/contracts";',
      "export default defineService({ encore: { endpoints: { mode: EncoreEndpointMode.Typed } } });",
      "",
    ].join("\n");
    const mapped = writeFixtureMember("shop", {
      "stackra.config.ts": config,
      "tsconfig.json":
        '// header\n{ "compilerOptions": { "paths": {\n  "#src/*": ["./src/*"],\n  "~encore/*": [ "./encore.gen/*" ]\n} } }\n',
    });
    expect(readMemberFacts(mapped).encoreEndpoints).toEqual({ mode: "typed", encorePath: true });
    const other = writeFixtureMember("shop", {
      "stackra.config.ts": config,
      "tsconfig.json": '{ "compilerOptions": { "paths": { "~encore/*": ["./generated/*"] } } }\n',
    });
    expect(readMemberFacts(other).encoreEndpoints).toEqual({ mode: "typed" });
  });

  it("parses the tsconfig as JSONC: a commented-out ~encore/* entry does not count (STA-2934 L5)", () => {
    const config = [
      'import { defineService, EncoreEndpointMode } from "@stackra/contracts";',
      "export default defineService({ encore: { endpoints: { mode: EncoreEndpointMode.Typed } } });",
      "",
    ].join("\n");
    for (const tsconfig of [
      '{ "compilerOptions": { "paths": {\n  // "~encore/*": ["./encore.gen/*"]\n} } }\n',
      '{ "compilerOptions": { "paths": { /* "~encore/*": ["./encore.gen/*"] */ } } }\n',
      '{ "compilerOptions": { "paths": {} } }\n// "~encore/*": ["./encore.gen/*"]\n',
      '{ "compilerOptions": { "paths": { "~encore/*": ["./encore.gen/*", "./other/*"] } } }\n',
      '{ "compilerOptions": { "paths": { "~encore/*": ["./encore.gen/*"] }\n',
    ]) {
      const root = writeFixtureMember("shop", {
        "stackra.config.ts": config,
        "tsconfig.json": tsconfig,
      });
      expect(readMemberFacts(root).encoreEndpoints).toEqual({ mode: "typed" });
    }
    const trailing = writeFixtureMember("shop", {
      "stackra.config.ts": config,
      "tsconfig.json":
        '{\n  "compilerOptions": {\n    "paths": { "~encore/*": ["./encore.gen/*",], },\n  },\n}\n',
    });
    expect(readMemberFacts(trailing).encoreEndpoints).toEqual({ mode: "typed", encorePath: true });
  });

  it("keeps an actor's keyFields as written (STA-2934 M1)", () => {
    expect(
      written(
        '{ encore: { endpoints: { mode: EncoreEndpointMode.Typed, actor: { from: "#node/a.function", name: "a", keyFields: ["apiKeyId"] } } } }',
      ),
    ).toEqual({
      mode: "typed",
      actor: { from: "#node/a.function", name: "a", keyFields: ["apiKeyId"] },
    });
  });

  it("keeps a mode that is no EncoreEndpointMode case as written, for the check to refuse; none without the section", () => {
    expect(written('{ encore: { endpoints: { mode: "typed" } } }')).toEqual({ mode: "typed" });
    expect(written("{ encore: { endpoints: { mode: EncoreEndpointMode.Fancy } } }")).toEqual({
      mode: "Fancy",
    });
    expect(written("{ encore: { endpoints: { mode: Other.Typed } } }")).toEqual({
      mode: "Other.Typed",
    });
    expect(written("{ encore: {} }")).toBeUndefined();
    expect(written("{}")).toBeUndefined();
  });
});
