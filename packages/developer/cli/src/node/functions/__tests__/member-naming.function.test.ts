/**
 * Stackra file contract:
 * Purpose: unit tests of `memberNaming`: the framework and OS names with no product, the product key from the root
 *          runway, `--scope` as a product key or an npm scope, `catalog:stackra` when the workspace has that
 *          catalog, and the app's own `stackra.scope` before the product key (A15), and without it the root package's
 *          own scope unless first-party (STA-2890).
 * Boundary: test only; writes a throwaway workspace in the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0349 (decision 2); STA-1210; STA-2877 plan item A15; STA-2890.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { memberNaming } from "#node/functions/member-naming.function";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-naming-"));
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages: []\n");
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("memberNaming", () => {
  it("keeps the framework and OS names with no product", () => {
    expect(memberNaming(root, "package", "loyalty-kit")).toEqual({
      packageName: "@stackra/loyalty-kit",
      stackraVersion: "workspace:*",
    });
    expect(memberNaming(root, "service", "orders").packageName).toBe("@figentra/service-orders");
  });

  it("uses the root runway product key and the stackra catalog", () => {
    writeFileSync(join(root, "runway.yaml"), "version: 3\nproduct:\n  key: velora\n");
    writeFileSync(join(root, "pnpm-workspace.yaml"), "catalogs:\n  stackra: {}\n");
    expect(memberNaming(root, "service", "salon")).toEqual({
      packageName: "@figentra/velora-service-salon",
      stackraVersion: "catalog:stackra",
    });
    expect(memberNaming(root, "package", "rules").packageName).toBe("@figentra/velora-rules");
  });

  it("names a member under the app's own scope by default, before the runway's product key (A15, L24)", () => {
    // What `stackra create` writes: a runway with a product key, and the app's scope in package.json.
    writeFileSync(join(root, "runway.yaml"), "version: 3\nproduct:\n  key: zylok9\n");
    writeFileSync(join(root, "pnpm-workspace.yaml"), "catalogs:\n  stackra: {}\n");
    writeFileSync(
      join(root, "package.json"),
      '{"name":"zylo-k9","stackra":{"encore":"1.58.10","scope":"@zylo-k9"}}',
    );
    expect(memberNaming(root, "service", "x")).toEqual({
      packageName: "@zylo-k9/service-x",
      stackraVersion: "catalog:stackra",
    });
    expect(memberNaming(root, "package", "kit").packageName).toBe("@zylo-k9/kit");
    // --scope still wins, as a product key or as an npm scope.
    expect(memberNaming(root, "service", "x", "commerce").packageName).toBe(
      "@figentra/commerce-service-x",
    );
    expect(memberNaming(root, "service", "x", "@other").packageName).toBe("@other/service-x");
    // A scope that is not @kebab is ignored, and the product key names the member as before.
    writeFileSync(join(root, "package.json"), '{"name":"zylo-k9","stackra":{"scope":"Zylo"}}');
    expect(memberNaming(root, "service", "x").packageName).toBe("@figentra/zylok9-service-x");
  });

  it("falls back to the root package's own scope without stackra.scope, never a first-party one (STA-2890)", () => {
    // An app `stackra create` made before it wrote `stackra.scope`: its runway still has a product key.
    writeFileSync(join(root, "runway.yaml"), "version: 3\nproduct:\n  key: velora\n");
    writeFileSync(join(root, "package.json"), JSON.stringify({ name: "@acme/platform" }));
    expect(memberNaming(root, "service", "orders").packageName).toBe("@acme/service-orders");
    expect(memberNaming(root, "package", "kit").packageName).toBe("@acme/kit");
    // stackra.scope wins over the name, and --scope over both.
    writeFileSync(
      join(root, "package.json"),
      JSON.stringify({ name: "@acme/platform", stackra: { scope: "@acme-co" } }),
    );
    expect(memberNaming(root, "service", "orders").packageName).toBe("@acme-co/service-orders");
    expect(memberNaming(root, "service", "orders", "commerce").packageName).toBe(
      "@figentra/commerce-service-orders",
    );
    // A first-party or unscoped root package is a Figentra repository: the product key names the member.
    for (const name of ["@figentra/velora", "@stackra/velora", "@stackra-pro/velora", "velora"]) {
      writeFileSync(join(root, "package.json"), JSON.stringify({ name }));
      expect(memberNaming(root, "service", "salon").packageName).toBe(
        "@figentra/velora-service-salon",
      );
    }
    // An ignored stackra.scope leaves the name's scope to answer, never a refusal.
    writeFileSync(
      join(root, "package.json"),
      JSON.stringify({ name: "@acme/platform", stackra: { scope: "Acme" } }),
    );
    expect(memberNaming(root, "service", "orders").packageName).toBe("@acme/service-orders");
  });

  it("lets --scope win", () => {
    writeFileSync(join(root, "runway.yaml"), "version: 3\nproduct:\n  key: velora\n");
    expect(memberNaming(root, "service", "orders", "commerce").packageName).toBe(
      "@figentra/commerce-service-orders",
    );
    expect(memberNaming(root, "service", "orders", "@acme").packageName).toBe(
      "@acme/service-orders",
    );
    expect(memberNaming(root, "package", "kit", "@acme").packageName).toBe("@acme/kit");
  });
});
