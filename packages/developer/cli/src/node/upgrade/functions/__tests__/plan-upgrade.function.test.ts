/**
 * Stackra file contract:
 * Purpose: unit tests of `planUpgrade` on a throwaway app: it starts from the oldest pin, plans the codemods after it
 *          up to the target, edits every pin file (`@stackra-pro/*` too) and finds the services; it takes `--from` and
 *          `--only`; it refuses an app with no pin and no `--from`, a pin newer than the target, a version that is not
 *          exact and a `--from` newer than the target.
 * Boundary: test only; writes the app under the OS temp folder and removes it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0199 (decision 2); STA-145.
 */
import { afterEach, describe, expect, it } from "@stackra/testing";

import { CONSUMER_FILES } from "#node/upgrade/functions/__tests__/consumer-files";
import { TEST_CODEMOD } from "#node/upgrade/functions/__tests__/test-codemod";
import { fixtureWorkspace } from "#node/upgrade/functions/__tests__/fixture-workspace";
import { planUpgrade } from "#node/upgrade/functions/plan-upgrade.function";
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

const OLDER: UpgradeCodemod = { ...TEST_CODEMOD, id: "older", version: "0.35.0" };
const CODEMODS = [OLDER, TEST_CODEMOD];

let cleanup: (() => void) | undefined;

/** Writes an app and remembers to remove it. */
function workspace(files: Readonly<Record<string, string>>): string {
  const { root, remove } = fixtureWorkspace(files);
  cleanup = remove;
  return root;
}

afterEach(() => cleanup?.());

describe("planUpgrade", () => {
  it("starts from the oldest pin, edits every pin file, and finds the services", () => {
    const root = workspace(CONSUMER_FILES);
    const plan = planUpgrade(root, { to: "0.37.0", codemods: CODEMODS });
    expect(plan.from).toBe("0.35.0");
    expect(plan.to).toBe("0.37.0");
    // 0.35.0 is the version the app is on, so only the codemod after it runs.
    expect(plan.codemods.map((codemod) => codemod.id)).toEqual(["services-prepare"]);
    expect(plan.manifests.map((edit) => edit.file)).toEqual([
      "pnpm-workspace.yaml",
      "services/orders/package.json",
    ]);
    expect(plan.manifests[0]?.after).toContain('"@stackra/ui": 0.37.0');
    expect(plan.manifests[0]?.after).toContain('"@stackra-pro/ui": 0.37.0');
    expect(plan.manifests[1]?.after).toContain('"@stackra/identity": "^0.37.0"');
    expect(plan.services).toEqual(["services/orders"]);
  });

  it("takes --from and --only", () => {
    const root = workspace(CONSUMER_FILES);
    const plan = planUpgrade(root, {
      to: "0.37.0",
      from: "0.34.0",
      only: ["older"],
      codemods: CODEMODS,
    });
    expect(plan.from).toBe("0.34.0");
    expect(plan.codemods.map((codemod) => codemod.id)).toEqual(["older"]);
  });

  it("refuses: no pin and no --from, a pin newer than the target, a version that is not exact", () => {
    const empty = workspace({ "package.json": '{ "name": "x" }\n' });
    expect(() => planUpgrade(empty, { to: "0.37.0", codemods: CODEMODS })).toThrow(
      /no @stackra\/\* version is pinned/,
    );
    cleanup?.();
    const root = workspace(CONSUMER_FILES);
    expect(() => planUpgrade(root, { to: "0.36.0", codemods: CODEMODS })).toThrow(
      /pnpm-workspace.yaml pins @stackra\/actions 0.36.1, newer than 0.36.0/,
    );
    expect(() => planUpgrade(root, { to: "latest", codemods: CODEMODS })).toThrow(
      "--to must be an exact version such as 0.33.1, not latest",
    );
    expect(() => planUpgrade(root, { to: "0.37.0", from: "0.38.0", codemods: CODEMODS })).toThrow(
      "--from 0.38.0 is newer than the target 0.37.0",
    );
  });
});
