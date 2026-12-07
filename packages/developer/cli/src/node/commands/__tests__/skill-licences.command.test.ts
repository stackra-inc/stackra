/**
 * Stackra file contract:
 * Purpose: unit tests of `SkillLicencesCommand` on the console: each licence finding is a row and exits 1, the
 *          findings are the `--json` data as `{ dir: "", text }`, and a clean tree prints the all-clear line; an app
 *          with no licence record skips with a note and exits 0, while the core repository without one still runs
 *          the check (STA-3462, R4).
 * Boundary: test only; the licence check and the checkout kind are replaced; the app cases use an empty temporary
 *           folder, so no file of this checkout is read.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0506; STA-1966.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { SkillLicencesCommand } from "#node/commands/skill-licences.command";
import { checkoutKind } from "#node/functions/checkout-kind.function";
import { LICENCE_RECORD } from "#node/skill-licences/constants/licence-record.constant";
import { checkLicences } from "#node/skill-licences/functions/check-licences.function";

vi.mock("#node/skill-licences/functions/check-licences.function", () => ({
  checkLicences: vi.fn(),
}));
vi.mock("#node/functions/checkout-kind.function", () => ({ checkoutKind: vi.fn() }));

/** An empty workspace: no licence record unless a case writes one. */
let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-skill-licences-"));
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages: []\n");
  vi.mocked(checkLicences).mockReset();
  // The core repository by default, as the first cases assume; the app cases set their own.
  vi.mocked(checkoutKind).mockReset().mockReturnValue("core");
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("SkillLicencesCommand", () => {
  it("exits 1 on a finding, the findings as --json data", async () => {
    vi.mocked(checkLicences).mockReturnValue(["skill archify has no record"]);
    const result = await runCommandForTest([SkillLicencesCommand], ["skill-licences", "--json"]);
    expect(result.exitCode).toBe(1);
    expect(result.json).toEqual({
      ok: false,
      data: [{ dir: "", text: "skill archify has no record" }],
    });
  });

  it("prints the all-clear line and exits 0", async () => {
    vi.mocked(checkLicences).mockReturnValue([]);
    const result = await runCommandForTest([SkillLicencesCommand], ["skill-licences"]);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("every skill and enabled plugin carries an allowed licence");
  });

  it("skips with a note in an app that has no licence record, the --json data empty", async () => {
    vi.mocked(checkoutKind).mockReturnValue("app");
    const result = await runCommandForTest([SkillLicencesCommand], ["skill-licences", "--json"], {
      cwd: root,
    });
    expect(result.exitCode).toBe(0);
    expect(result.json).toEqual({ ok: true, data: [] });
    expect(checkLicences).not.toHaveBeenCalled();
  });

  it("checks an app that keeps a licence record", async () => {
    vi.mocked(checkoutKind).mockReturnValue("app");
    mkdirSync(dirname(join(root, LICENCE_RECORD)), { recursive: true });
    writeFileSync(join(root, LICENCE_RECORD), "skills: {}\n");
    vi.mocked(checkLicences).mockReturnValue(["skill skills/x: no licence recorded"]);
    const result = await runCommandForTest([SkillLicencesCommand], ["skill-licences"], {
      cwd: root,
    });
    expect(result.exitCode).toBe(1);
  });

  it("still runs the check in the core repository without a record", async () => {
    vi.mocked(checkLicences).mockReturnValue([`${LICENCE_RECORD} is missing`]);
    const result = await runCommandForTest([SkillLicencesCommand], ["skill-licences"], {
      cwd: root,
    });
    expect(result.exitCode).toBe(1);
  });
});
