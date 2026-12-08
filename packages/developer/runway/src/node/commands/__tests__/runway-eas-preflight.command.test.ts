/**
 * Stackra file contract:
 * Purpose: unit tests of `RunwayEasPreflightCommand` in a temporary repository: an app with a missing step exits 1 and
 *          names the step and its fix; a complete app exits 0 and prints the Apple team variables; a capability added
 *          since `--since` is noted; an unreadable `--since` is said, not fatal; an unknown app is refused.
 * Boundary: test only; `git show` is answered through the command's runner field.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3701.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { describe, expect, it } from "@stackra/testing";

import { RunwayEasPreflightCommand } from "#node/commands/runway-eas-preflight.command";

/** The root runway of an app `staff` with `extra` YAML lines under it. */
function runway(extra: string): string {
  return `version: 3
mobile:
  staff:
    identity:
      ios: { team: ABCDE12345 }
    capabilities: [push, apple-sign-in]
${extra}`;
}

/** Runs the command in a fresh repository; `previous` answers `git show <ref>:runway.yaml` (undefined: it fails). */
async function run(argv: readonly string[], extra: string, previous: string | undefined) {
  const cwd = mkdtempSync(join(tmpdir(), "runway-eas-preflight-"));
  writeFileSync(join(cwd, "pnpm-workspace.yaml"), "packages: []\n");
  writeFileSync(join(cwd, "runway.yaml"), runway(extra));
  writeFileSync(
    join(cwd, "eas.json"),
    JSON.stringify({ submit: { production: { ios: { ascAppId: "6740000000" } } } }),
  );
  class Preflight extends RunwayEasPreflightCommand {
    override run = async () => {
      if (previous === undefined) throw new Error("fatal: invalid object name");
      return previous;
    };
  }
  const result = await runCommandForTest([Preflight], ["eas:preflight", ...argv], { cwd });
  return { result, output: result.stdout + result.stderr };
}

describe(RunwayEasPreflightCommand, () => {
  /** No team type, no linked key, no first upload: a submit stops, naming each step. */
  it("fails a submit with missing steps, naming each with its fix", async () => {
    const { result, output } = await run(["staff", "--action", "submit"], "", runway(""));
    expect(result.exitCode).toBe(1);
    expect(output).toContain("asc-api-key: no App Store Connect API key is linked for staff");
    expect(output).toContain("apple-team: EXPO_APPLE_TEAM_TYPE cannot be set for staff");
    expect(output).toContain("android-first-upload:");
    expect(output).toContain("eas submit preflight of staff: 3 steps missing");
  });

  /** Everything in place: it passes and prints the variables Runway passes to eas. */
  it("passes a complete app and prints the Apple team variables", async () => {
    const extra = `    eas: { appleTeamType: COMPANY_OR_ORGANIZATION, ascApiKey: expo }
    stores: { google: { firstUpload: done } }
`;
    const { result, output } = await run(["staff", "--action", "submit"], extra, runway(extra));
    expect(result.exitCode).toBe(0);
    expect(output).toContain("EXPO_APPLE_TEAM_ID=ABCDE12345");
    expect(output).toContain("EXPO_APPLE_TEAM_TYPE=COMPANY_OR_ORGANIZATION");
  });

  /** Sign in with Apple added since the last release is noted on a build; the build still passes. */
  it("notes a capability added since --since", async () => {
    const extra = "    eas: { appleTeamType: COMPANY_OR_ORGANIZATION }\n";
    const before = "version: 3\nmobile:\n  staff:\n    capabilities: [push]\n";
    const { result, output } = await run(
      ["staff", "--platform", "ios", "--since", "v1.2.0"],
      extra,
      before,
    );
    expect(result.exitCode).toBe(0);
    expect(output).toContain("profile-refresh: staff's capabilities changed (+apple-sign-in)");
  });

  /** A commit that cannot be read skips the note and says so. */
  it("says when the capabilities at --since cannot be read", async () => {
    const extra = "    eas: { appleTeamType: COMPANY_OR_ORGANIZATION }\n";
    const { result, output } = await run(["staff", "--platform", "ios"], extra, undefined);
    expect(result.exitCode).toBe(0);
    expect(output).toContain("the capabilities at HEAD~1 could not be read");
  });

  /** An app the runway does not declare is refused. */
  it("refuses an unknown app", async () => {
    const { result, output } = await run(["shopper"], "", runway(""));
    expect(result.exitCode).not.toBe(0);
    expect(output).toContain("runway.yaml declares no mobile app shopper under mobile");
  });
});
