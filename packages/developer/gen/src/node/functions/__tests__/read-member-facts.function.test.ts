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
});
