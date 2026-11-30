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
  });
});
