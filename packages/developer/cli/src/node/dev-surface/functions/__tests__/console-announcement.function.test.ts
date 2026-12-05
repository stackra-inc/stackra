/**
 * Stackra file contract:
 * Purpose: unit tests of `consoleAnnouncement`: the one-time sign-in link is printed only to a terminal; redirected
 *          output (a log file, a CI record) gets the bare origin; with no code (`--tunnel`, not dev) it says why. And
 *          the CLI's fragment and route are the console line's own (`DEV_SIGN_IN` in templates/console).
 * Boundary: test only; reads the console line's constant file as text.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0515 (decision 5).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { STACKRA_DEV_SIGN_IN } from "#node/dev-surface/constants/stackra-dev-sign-in.constant";
import { consoleAnnouncement } from "#node/dev-surface/functions/console-announcement.function";

const ORIGIN = "http://127.0.0.1:3710/";

describe("consoleAnnouncement", () => {
  it("prints the sign-in link to a terminal only", () => {
    expect(consoleAnnouncement(ORIGIN, "abc", true)).toContain(
      "http://127.0.0.1:3710/#stackra-dev-code=abc",
    );
    const redirected = consoleAnnouncement(ORIGIN, "abc", false);
    expect(redirected).not.toContain("abc");
    expect(redirected).toContain("printed only to a terminal");
  });

  it("says why there is no link under --tunnel or outside dev", () => {
    expect(consoleAnnouncement(ORIGIN, undefined, true)).toMatch(/no sign-in link: --tunnel/);
  });
});

describe("STACKRA_DEV_SIGN_IN", () => {
  it("matches the console line's fragment and route", () => {
    // Vitest runs in packages/developer/cli; the line is templates/console at the repository root.
    const line = readFileSync(
      join(process.cwd(), "../../../templates/console/src/constants/dev-sign-in.constant.ts"),
      "utf8",
    );
    expect(line).toContain(`fragment: "${STACKRA_DEV_SIGN_IN.fragment}"`);
    expect(line).toContain(`path: "${STACKRA_DEV_SIGN_IN.path}"`);
  });
});
