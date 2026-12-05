/**
 * Stackra file contract:
 * Purpose: unit tests of `hasPermissionStatic`: a static counts with or without `readonly` and with a type
 *          annotation; one inside a comment or a string does not, nor a different name that starts the same.
 * Boundary: test only; pure input.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 question 7 (review L5).
 */
import { describe, expect, it } from "@stackra/testing";

import { hasPermissionStatic } from "#node/functions/has-permission-static.function";

describe("hasPermissionStatic", () => {
  it.each([
    ["static readonly read = Permission.L0;", true],
    ["static read = Permission.L0;", true],
    ["static readonly read: Risk = Permission.L0;", true],
    ["// static readonly read = Permission.L0;", false],
    ["/* static readonly read = Permission.L0; */", false],
    ['const text = "static readonly read = 1";', false],
    ["static readonly reader = Permission.L0;", false],
  ])("reads %s as %s", (line, found) => {
    expect(
      hasPermissionStatic(
        `export class NotePermissions extends Permissions {\n  ${line}\n}\n`,
        "read",
      ),
    ).toBe(found);
  });
});
