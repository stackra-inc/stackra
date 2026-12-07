/**
 * Stackra file contract:
 * Purpose: hold `gitIdentityMissing` to git's own "no identity" errors: each form git prints when it has no
 *          `user.name` or `user.email` (the banner, the auto-detect failure seen on a fresh build box with exit 128,
 *          the empty name, `user.useConfigOnly`) is recognised, and a hook's refusal or any other failure is not; and
 *          `GIT_IDENTITY_COMMANDS` are the two global `git config` commands (STA-3462).
 * Boundary: pure function on in-memory text; runs no command.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0515 (enforcement); STA-1952 spec FR-012; STA-3462.
 */
import { describe, expect, it } from "@stackra/testing";

import { GIT_IDENTITY_COMMANDS } from "#node/create/constants/git-identity-commands.constant";
import { gitIdentityMissing } from "#node/create/functions/git-identity-missing.function";

/** What `git commit` printed on a fresh build box with no identity set (exit 128), as the process port kept it. */
const FRESH_BOX = `Author identity unknown

*** Please tell me who you are.

Run

  git config --global user.email "you@example.com"
  git config --global user.name "Your Name"

to set your account's default identity.
Omit --global to set the identity only in this repository.

fatal: unable to auto-detect email address (got 'root@box.(none)')
`;

describe("gitIdentityMissing", () => {
  it("recognises the failure a fresh build box prints (exit 128)", () => {
    expect(gitIdentityMissing(FRESH_BOX)).toBe(true);
  });

  it("recognises each form of git's no-identity error on its own", () => {
    for (const output of [
      "*** Please tell me who you are.",
      "fatal: unable to auto-detect email address (got 'dev@laptop.local')",
      "fatal: empty ident name (for <dev@laptop.local>) not allowed",
      "fatal: no email was given and auto-detection is disabled",
      "fatal: no name was given and auto-detection is disabled",
    ])
      expect(gitIdentityMissing(output), output).toBe(true);
  });

  it("recognises it inside a message and detail joined, as create reads a failed step", () => {
    const joined = `"git commit -q -m chore: create the app" failed with exit code 128\n${FRESH_BOX}`;
    expect(gitIdentityMissing(joined)).toBe(true);
  });

  it("does not take a hook's refusal or another failure for a missing identity", () => {
    for (const output of [
      "cspell: 1 issue in README.md\n",
      "oxfmt: 3 files are not formatted\nscript 'pre-commit' exited with code 1",
      "gitleaks: 1 leak found in .env\n",
      "subject may not be empty [subject-empty]\n",
      `"git commit -q -m chore: create the app" failed with exit code 1`,
      "",
    ])
      expect(gitIdentityMissing(output), output).toBe(false);
  });
});

describe("GIT_IDENTITY_COMMANDS", () => {
  it("are the two global git config commands, name then email", () => {
    expect(GIT_IDENTITY_COMMANDS).toEqual([
      'git config --global user.name "Your Name"',
      'git config --global user.email "you@example.com"',
    ]);
  });
});
