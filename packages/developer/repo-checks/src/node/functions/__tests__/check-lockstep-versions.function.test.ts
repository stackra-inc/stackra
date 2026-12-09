/**
 * Stackra file contract:
 * Purpose: unit tests of `checkLockstepVersions`: a member of a fixed group at another version is named with the
 *          version to set; private, ignored and ungrouped members, and a repository without a changesets config, are
 *          left alone.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0013 (decision 4, amendment 2026-12-09); STA-3930; ADR 0022 (test placement).
 */
import { describe, expect, it } from "@stackra/testing";

import { checkLockstepVersions } from "#node/functions/check-lockstep-versions.function";
import type { ReleaseMember } from "#node/types/release-member.type";

/** A member at `version`. */
const member = (name: string, version: string, isPrivate = false): ReleaseMember => ({
  path: `packages/x/${name.split("/")[1]}/package.json`,
  name,
  version,
  private: isPrivate,
});

const FIXED = JSON.stringify({ fixed: [["@stackra/*"]], ignore: ["@stackra/skipped"] });

describe("checkLockstepVersions", () => {
  it("names a fixed-group member at another version, with the group's version", () => {
    expect(
      checkLockstepVersions(FIXED, [
        member("@stackra/a", "0.36.1"),
        member("@stackra/b", "0.36.1"),
        member("@stackra/requirements", "0.35.0"),
      ]),
    ).toEqual([
      'packages/x/requirements/package.json: @stackra/requirements is at 0.35.0, but its fixed group (@stackra/*) is at 0.36.1; set "version" to 0.36.1 and regenerate its stackra.manifest.json (.changeset/config.json fixed, ADR 0013)',
    ]);
  });

  it("leaves private, ignored and ungrouped members alone", () => {
    expect(
      checkLockstepVersions(FIXED, [
        member("@stackra/a", "0.36.1"),
        member("@stackra/docs", "0.0.0", true),
        member("@stackra/skipped", "1.0.0"),
        member("@figentra/other", "3.2.0"),
      ]),
    ).toEqual([]);
  });

  it("has nothing to say without a changesets config, and names a config that is not JSON", () => {
    expect(checkLockstepVersions(undefined, [member("@stackra/a", "0.1.0")])).toEqual([]);
    expect(checkLockstepVersions("{", [])).toEqual([
      ".changeset/config.json: not valid JSON; the lockstep versions cannot be checked",
    ]);
  });
});
