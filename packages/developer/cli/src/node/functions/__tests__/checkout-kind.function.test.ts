/**
 * Stackra file contract:
 * Purpose: unit tests of `checkoutKind`: a workspace with the `@stackra/cli` member is `core`; an app made by
 *          `stackra create` (which only depends on the CLI), a folder with no workspace and a workspace whose
 *          manifest does not parse are `app`, so the core repository's own rules never fire outside it
 *          (STA-3462, R4).
 * Boundary: test only; writes fixture workspaces into temporary folders and removes them.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-2872; STA-3462.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "@stackra/testing";

import { checkoutKind } from "#node/functions/checkout-kind.function";

/** The fixture folders this file made, removed after each case. */
const made: string[] = [];

/** A temporary workspace whose members are `members` (folder to package.json text). */
function workspace(members: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "stackra-checkout-kind-"));
  made.push(root);
  writeFileSync(join(root, "package.json"), JSON.stringify({ name: "root", private: true }));
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - packages/*/*\n  - services/*\n");
  for (const [dir, manifest] of Object.entries(members)) {
    mkdirSync(join(root, dir), { recursive: true });
    writeFileSync(join(root, dir, "package.json"), manifest);
  }
  return root;
}

afterEach(() => {
  for (const root of made.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("checkoutKind", () => {
  it("is core where a member builds @stackra/cli", () => {
    const root = workspace({
      "packages/developer/cli": JSON.stringify({ name: "@stackra/cli" }),
      "packages/foundation/support": JSON.stringify({ name: "@stackra/support" }),
    });
    expect(checkoutKind(root)).toBe("core");
  });

  it("is app for a created app that only depends on the CLI", () => {
    const root = workspace({
      "services/billing": JSON.stringify({
        name: "@acme/billing",
        devDependencies: { "@stackra/cli": "0.34.0" },
      }),
    });
    expect(checkoutKind(root)).toBe("app");
  });

  it("is app for a folder that is no workspace at all", () => {
    const root = mkdtempSync(join(tmpdir(), "stackra-checkout-kind-"));
    made.push(root);
    expect(checkoutKind(root)).toBe("app");
  });

  it("is app, not a crash, when a member's manifest does not parse", () => {
    const root = workspace({ "services/billing": "{ not json" });
    expect(checkoutKind(root)).toBe("app");
  });
});
