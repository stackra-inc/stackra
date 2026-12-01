/**
 * Stackra file contract:
 * Purpose: unit tests of `readMemberFacts`: the member key from the folder, package facts, the layout from the
 *          `define*` call, an app's area and target codes, a missing package.json refused, and a deployed integration
 *          (`packages/integrations/<platform>`) read as an app with no `define*` call (STA-2936).
 * Boundary: test only; writes small fixtures under `.cache/`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (2026-10-23 item 14); ADR 0295 (decision 1); STA-2936.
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

  it("reads a deployed integration as an app, never as a library, unless its define call says otherwise (STA-2936)", () => {
    // No define call: the folder decides.
    const bare = { "stackra.config.ts": "export default {};\n" };
    expect(readMemberFacts(writeFixtureMember("packages/integrations/shopify", bare)).layout).toBe(
      "app",
    );
    const service = writeFixtureMember("packages/integrations/wordpress", {
      "stackra.config.ts":
        'import { defineService } from "@stackra/contracts";\nexport default defineService({});\n',
    });
    expect(readMemberFacts(service).layout).toBe("service");
    expect(readMemberFacts(writeFixtureMember("packages/data/search", bare)).layout).toBe(
      "package",
    );
  });

  it("reads a service's adopted Encore names as static data (STA-2933)", () => {
    const root = writeFixtureMember("reports", {
      "stackra.config.ts": [
        'import { ApiArea, defineService } from "@stackra/contracts";',
        "export default defineService({",
        "  area: ApiArea.App,",
        '  encore: { database: "reports", paths: { prefix: "/reports" }, crons: { "reports.digest.send@1": "reports-digests" } },',
        "});",
        "",
      ].join("\n"),
    });
    expect(readMemberFacts(root).encore).toEqual({
      database: "reports",
      paths: { prefix: "/reports" },
      crons: { "reports.digest.send@1": "reports-digests" },
    });
    const app = writeFixtureMember("web-encore", {
      "stackra.config.ts":
        'import { defineApp } from "@stackra/contracts";\nexport default defineApp({ encore: { service: "web" } });\n',
    });
    expect(readMemberFacts(app).encore).toBeUndefined();
  });

  it("carries a service's `encore` that is not inline static data, so it is refused (STA-2933)", () => {
    const root = writeFixtureMember("reports-shared", {
      "stackra.config.ts": [
        'import { defineService } from "@stackra/contracts";',
        'import { NAMES } from "./encore-names";',
        "export default defineService({ encore: NAMES });",
        "",
      ].join("\n"),
    });
    const facts = readMemberFacts(root);
    expect(facts.encore).toBeUndefined();
    expect(facts.encoreNotInline).toBe("NAMES");
    const listed = writeFixtureMember("reports-listed", {
      "stackra.config.ts":
        'import { defineService } from "@stackra/contracts";\nexport default defineService({ encore: ["reports"] });\n',
    });
    expect(readMemberFacts(listed).encoreNotInline).toBe('["reports"]');
    const inline = writeFixtureMember("reports-inline", {
      "stackra.config.ts":
        'import { defineService } from "@stackra/contracts";\nexport default defineService({ encore: { database: "reports" } });\n',
    });
    expect(readMemberFacts(inline).encoreNotInline).toBeUndefined();
    expect(readMemberFacts(inline).serviceDefinitionNotStatic).toBeUndefined();
  });

  it("carries a service whose `defineService` argument is a shorthand `{ encore }`, so it is refused (STA-2933)", () => {
    const root = writeFixtureMember("reports-shorthand", {
      "stackra.config.ts": [
        'import { defineService } from "@stackra/contracts";',
        'const encore = { database: "shop_db" };',
        "export default defineService({ encore });",
        "",
      ].join("\n"),
    });
    const facts = readMemberFacts(root);
    expect(facts.layout).toBe("service");
    expect(facts.encore).toBeUndefined();
    expect(facts.serviceDefinitionNotStatic).toMatch(/a shorthand or method property `encore`/);
  });

  it("carries a service whose `encore` spreads a shared constant, so it is refused (STA-2933)", () => {
    const root = writeFixtureMember("reports-spread", {
      "stackra.config.ts": [
        'import { defineService } from "@stackra/contracts";',
        'import { BASE } from "./encore-names";',
        'export default defineService({ encore: { ...BASE, database: "shop_db" } });',
        "",
      ].join("\n"),
    });
    const facts = readMemberFacts(root);
    expect(facts.encore).toBeUndefined();
    expect(facts.serviceDefinitionNotStatic).toMatch(/a spread/);
  });

  it("carries a service whose argument is a reference or whose call gen cannot find (STA-2933)", () => {
    const referenced = writeFixtureMember("reports-referenced", {
      "stackra.config.ts":
        'import { defineService } from "@stackra/contracts";\nimport { CONFIG } from "./config";\nexport default defineService(CONFIG);\n',
    });
    expect(readMemberFacts(referenced).serviceDefinitionNotStatic).toBe(
      "it is `CONFIG`, not an inline object",
    );
    // A call written with a type argument is not one `defineCall` reads; the folder still makes it a service.
    const generic = writeFixtureMember("services/reports-generic", {
      "stackra.config.ts":
        'import { defineService } from "@stackra/contracts";\nexport default defineService<object>({ encore: { database: "shop_db" } });\n',
    });
    expect(readMemberFacts(generic)).toMatchObject({
      layout: "service",
      serviceDefinitionNotStatic: "no `export default defineService({ ... })` call was found",
    });
    expect(readMemberFacts(generic).encore).toBeUndefined();
    const plain = writeFixtureMember("reports-plain", {
      "stackra.config.ts":
        'import { defineService } from "@stackra/contracts";\nexport default defineService({ area: "app" });\n',
    });
    expect(readMemberFacts(plain).serviceDefinitionNotStatic).toBeUndefined();
    const app = writeFixtureMember("web-shorthand", {
      "stackra.config.ts":
        'import { defineApp } from "@stackra/contracts";\nconst targets = [];\nexport default defineApp({ targets });\n',
    });
    expect(readMemberFacts(app).serviceDefinitionNotStatic).toBeUndefined();
  });

  it("carries an adopted name written as a reference, which would read back as its own text (STA-2933)", () => {
    const root = writeFixtureMember("reports-named-by-reference", {
      "stackra.config.ts": [
        'import { ApiArea, defineService } from "@stackra/contracts";',
        'const shop_db = "orders";',
        "export default defineService({ area: ApiArea.App, encore: { database: shop_db } });",
        "",
      ].join("\n"),
    });
    expect(readMemberFacts(root).serviceDefinitionNotStatic).toBe(
      "`encore.database` is the reference `shop_db`, not a quoted name",
    );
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

  it("reads `encore` as the adopted names and the typed-endpoint section side by side (STA-2933, STA-2934)", () => {
    const root = writeFixtureMember("shop", {
      "stackra.config.ts": [
        'import { defineService, EncoreEndpointMode } from "@stackra/contracts";',
        "export default defineService({",
        "  encore: {",
        '    database: "shop_db",',
        '    crons: { "shop.order.expire@1": "shop-expiry" },',
        "    endpoints: { mode: EncoreEndpointMode.Typed },",
        "  },",
        "});",
        "",
      ].join("\n"),
    });
    const facts = readMemberFacts(root);
    expect(facts.encore).toEqual({
      database: "shop_db",
      crons: { "shop.order.expire@1": "shop-expiry" },
    });
    expect(facts.encoreEndpoints).toEqual({ mode: "typed" });
    // The section's enum case is not an adopted name written as a reference.
    expect(facts.serviceDefinitionNotStatic).toBeUndefined();
    expect(facts.encoreNotInline).toBeUndefined();
    // Only the section: no adopted names.
    const typedOnly = readMemberFacts(
      writeFixtureMember("shop", {
        "stackra.config.ts":
          'import { defineService, EncoreEndpointMode } from "@stackra/contracts";\nexport default defineService({ encore: { endpoints: { mode: EncoreEndpointMode.Typed } } });\n',
      }),
    );
    expect(typedOnly.encore).toBeUndefined();
    expect(typedOnly.serviceDefinitionNotStatic).toBeUndefined();
  });

  it("still refuses a reference among the adopted names, and an `encore` not written inline, beside the typed section (STA-2933)", () => {
    const named = readMemberFacts(
      writeFixtureMember("shop", {
        "stackra.config.ts": [
          'import { defineService, EncoreEndpointMode } from "@stackra/contracts";',
          'const shop_db = "orders";',
          "export default defineService({ encore: { database: shop_db, endpoints: { mode: EncoreEndpointMode.Typed } } });",
          "",
        ].join("\n"),
      }),
    );
    expect(named.serviceDefinitionNotStatic).toBe(
      "`encore.database` is the reference `shop_db`, not a quoted name",
    );
    expect(named.encoreEndpoints).toEqual({ mode: "typed" });
    const shorthand = readMemberFacts(
      writeFixtureMember("shop", {
        "stackra.config.ts": [
          'import { defineService, EncoreEndpointMode } from "@stackra/contracts";',
          "const encore = { endpoints: { mode: EncoreEndpointMode.Typed } };",
          "export default defineService({ encore });",
          "",
        ].join("\n"),
      }),
    );
    expect(shorthand.serviceDefinitionNotStatic).toMatch(/a shorthand or method property `encore`/);
  });
});
