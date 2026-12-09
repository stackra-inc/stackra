/**
 * Stackra file contract:
 * Purpose: unit tests of `UpgradeNotesCommand` on a throwaway app on 0.36.1 (one service pin on 0.35.0): it prints the
 *          0.37 note from the app's oldest pin to the registry's latest release, takes `--from` and `--to`, answers the
 *          notes as `--json`, says when a move asks nothing of the app, and refuses an inexact version and a `--from`
 *          newer than `--to` with exit 2.
 * Boundary: test only; `httpCatalogueClient` is mocked, so no network is reached. Writes the app under the OS temp
 *           folder and removes it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0199 (decision 2); ADR 0013 (decision 5); STA-145.
 */
import type { CatalogueItem } from "@stackra/skills/contracts";

import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { UpgradeNotesCommand } from "#node/commands/upgrade-notes.command";
import { httpCatalogueClient } from "#node/functions/http-catalogue-client.function";
import { CONSUMER_FILES } from "#node/upgrade/functions/__tests__/consumer-files";
import { fixtureWorkspace } from "#node/upgrade/functions/__tests__/fixture-workspace";

vi.mock("#node/functions/http-catalogue-client.function", () => ({ httpCatalogueClient: vi.fn() }));

let root: string;
let remove: () => void;

beforeEach(() => {
  ({ root, remove } = fixtureWorkspace(CONSUMER_FILES));
  vi.mocked(httpCatalogueClient).mockReturnValue({
    item: async (name: string) => ({ name, latest: "0.37.0" }) as CatalogueItem,
    tarball: async () => {
      throw new Error("not read");
    },
  });
});

afterEach(() => remove());

describe("UpgradeNotesCommand", () => {
  it("prints the notes from the oldest pin to the latest release", async () => {
    const result = await runCommandForTest([UpgradeNotesCommand], ["upgrade-notes"], { cwd: root });
    expect(result.exitCode, result.stderr).toBe(0);
    expect(result.stdout).toContain("Upgrade notes 0.35.0 → 0.37.0");
    expect(result.stdout).toContain("Upgrade to 0.37 (pending)");
    expect(result.stdout).toContain("https://docs.stackra.figentra.com/customers/upgrading/0-37");
    expect(result.stdout).toContain("- Move the pins and install:");
  });

  it("answers the notes as --json for a --from and --to", async () => {
    const result = await runCommandForTest(
      [UpgradeNotesCommand],
      ["upgrade-notes", "--from", "0.36.1", "--to", "0.37.0", "--json"],
      { cwd: root },
    );
    expect(result.exitCode).toBe(0);
    const data = (result.json as { data: { notes: { line: string; text?: string }[] } }).data;
    expect(data.notes.map((note) => note.line)).toEqual(["0-37"]);
    expect(data.notes[0]?.text).toContain("tenant stores move to Postgres");
  });

  it("says when a move asks nothing of the app", async () => {
    const result = await runCommandForTest(
      [UpgradeNotesCommand],
      ["upgrade-notes", "--from", "0.37.0", "--to", "0.37.1"],
      { cwd: root },
    );
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("asks nothing of the app");
  });

  it("refuses an inexact version and a --from newer than --to with exit 2", async () => {
    for (const [argv, says] of [
      [["upgrade-notes", "--to", "next"], "--to must be an exact version"],
      [
        ["upgrade-notes", "--from", "0.38.0", "--to", "0.37.0"],
        "--from 0.38.0 is newer than --to 0.37.0",
      ],
    ] as const) {
      const result = await runCommandForTest([UpgradeNotesCommand], [...argv], { cwd: root });
      expect(result.exitCode, argv.join(" ")).toBe(2);
      expect(result.stderr, argv.join(" ")).toContain(says);
    }
  });
});
