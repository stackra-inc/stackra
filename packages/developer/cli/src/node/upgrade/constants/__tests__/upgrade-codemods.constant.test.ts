/**
 * Stackra file contract:
 * Purpose: the registry test of `stackra upgrade` (ADR 0199 Enforcement): unique kebab-case ids, exact versions,
 *          oldest release first, a note and a source each; an entry is a note with its manual step and, at most,
 *          commands (the source engines are a follow-up), so no entry carries a rename or a report; the step codemods
 *          run `stackra encore:prepare` once per service. The release gate is held on this repository: every break
 *          mark in a pending `@stackra/*` changeset or an `@stackra/*` changelog entry from 0.4.0 on has an entry
 *          (`stackra upgrade-notes`), and the upgrades the review named (0.20.0 to 0.29.0, 0.5.0 to 0.8.0) and 0.33.1 to
 *          0.34.0 print the notes of the releases in between.
 * Boundary: test only; reads this repository's changesets and changelogs, writes no file.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0199 (decision 2 and Enforcement); STA-145.
 */
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

import { UPGRADE_CODEMODS } from "#node/upgrade/constants/upgrade-codemods.constant";
import { UPGRADE_VERSION_PATTERN } from "#node/upgrade/constants/upgrade-version-pattern.constant";
import { workspaceRoot } from "#node/functions/workspace-root.function";
import { checkUpgradeNotes } from "#node/upgrade/functions/check-upgrade-notes.function";
import { compareUpgradeVersions } from "#node/upgrade/functions/compare-upgrade-versions.function";
import { planUpgradeCodemods } from "#node/upgrade/functions/plan-upgrade-codemods.function";
import { readReleaseNotes } from "#node/upgrade/functions/read-release-notes.function";
import { upgradeStepRuns } from "#node/upgrade/functions/upgrade-step-runs.function";

/** This repository's root, where the release notes are. */
const REPOSITORY = workspaceRoot(fileURLToPath(new URL(".", import.meta.url)));

const codemodOf = (id: string) => {
  const codemod = UPGRADE_CODEMODS.find((entry) => entry.id === id);
  if (codemod === undefined) throw new Error(`no codemod ${id}`);
  return codemod;
};

describe("UPGRADE_CODEMODS", () => {
  it("has unique kebab-case ids, exact versions oldest first, and a title, note and source each", () => {
    const ids = UPGRADE_CODEMODS.map((codemod) => codemod.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const codemod of UPGRADE_CODEMODS) {
      expect(codemod.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(codemod.version).toMatch(UPGRADE_VERSION_PATTERN);
      expect(codemod.title.length).toBeGreaterThan(0);
      expect(codemod.note.length).toBeGreaterThan(40);
      expect(codemod.source.length).toBeGreaterThan(0);
    }
    const versions = UPGRADE_CODEMODS.map((codemod) => codemod.version);
    expect(versions).toEqual(versions.toSorted(compareUpgradeVersions));
  });

  it("keeps every entry to a note and commands: no entry carries a source rewrite or report", () => {
    for (const codemod of UPGRADE_CODEMODS)
      expect(Object.keys(codemod).toSorted(), codemod.id).toEqual(
        [
          "id",
          "note",
          "source",
          "title",
          "version",
          ...(codemod.steps ? ["steps"] : []),
        ].toSorted(),
      );
  });

  it("runs stackra encore:prepare once in every service for the two Encore codemods", () => {
    const runs = upgradeStepRuns(
      [codemodOf("services-encore-app-root"), codemodOf("services-tsconfig-no-base-url")],
      ["services/orders", "services/billing"],
    );
    expect(
      runs.map((run) => `${run.cwd}: ${run.command.join(" ")} (${run.why.join(", ")})`),
    ).toEqual([
      ".: pnpm install (install)",
      "services/orders: pnpm exec stackra encore:prepare (services-encore-app-root, services-tsconfig-no-base-url)",
      "services/billing: pnpm exec stackra encore:prepare (services-encore-app-root, services-tsconfig-no-base-url)",
      ".: pnpm exec stackra gen (gen)",
    ]);
  });

  it("covers every break mark in this repository's @stackra/* changesets and changelogs (stackra upgrade-notes)", () => {
    const notes = readReleaseNotes(REPOSITORY);
    // The floor's own release is read, so the check cannot pass by reading nothing.
    expect(notes.some((note) => note.version === "0.4.0")).toBe(true);
    expect(checkUpgradeNotes(notes, UPGRADE_CODEMODS)).toEqual([]);
  });

  it.each([
    {
      from: "0.20.0",
      to: "0.29.0",
      ids: [
        "tenancy-factory-owner-id",
        "integrations-peer",
        "tenancy-memory-tier-isolation",
        "peers-no-fork",
        "gen-tool-reason",
        "gen-guarded-http",
        "packages-tenancy-contract-step",
        "webhooks-row-owners",
        "outbox-row-owners",
        "workflow-journal-row-owners",
        "settings-typed-fields",
      ],
    },
    { from: "0.5.0", to: "0.8.0", ids: ["runway-unread-fields-dropped"] },
    {
      from: "0.33.1",
      to: "0.34.0",
      ids: [
        "config-declared-dev-refused",
        "database-frozen-migrations-lock",
        "gen-engine-free-codes",
        "actions-idempotency-holder",
        "mcp-runtime-tool-names",
        "config-one-environment-reader",
        "runway-engine-block-removed",
        "app-runway-config-at-boot",
        "scope-from-token",
        "tenancy-scope-ownership-database",
        "skills-runtime-target-rename",
        "runway-worker-version-proof",
      ],
    },
  ])("plans the entry of every release with a break from $from to $to", ({ from, to, ids }) => {
    expect(planUpgradeCodemods(UPGRADE_CODEMODS, from, to).map((codemod) => codemod.id)).toEqual(
      ids,
    );
  });
});
