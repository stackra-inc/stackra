/**
 * Stackra file contract:
 * Purpose: unit tests of `MOBILE_APP_SCHEMA`'s source rule (STA-3665): an app names exactly one of a template line and
 *          an `app:mobile` member (`apps/<name>`), and a member app lists no `packages`, since it imports its own.
 * Boundary: test only; parses plain objects.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0439 (decision 2); ADR 0441 (decision 3).
 */
import { describe, expect, it } from "@stackra/testing";

import { MOBILE_APP_SCHEMA } from "#core/constants/mobile-app-schema.constant";

/** The issue paths of parsing `app`, or none. */
function pathsOf(app: unknown): string[] {
  const result = MOBILE_APP_SCHEMA.safeParse(app);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
}

describe("MOBILE_APP_SCHEMA", () => {
  it("accepts a template line or a member", () => {
    expect(pathsOf({ template: "stackra/mobile@0", packages: ["@acme/field"] })).toEqual([]);
    expect(pathsOf({ member: "apps/field", eas: { channel: "production" } })).toEqual([]);
  });

  it("refuses both sources, neither, a member outside apps/ and packages beside a member", () => {
    expect(pathsOf({ template: "stackra/mobile@0", member: "apps/field" })).toEqual(["member"]);
    expect(pathsOf({ eas: { channel: "production" } })).toEqual(["template"]);
    expect(pathsOf({ member: "packages/field" })).toEqual(["member"]);
    expect(pathsOf({ member: "apps/field", packages: ["@acme/field"] })).toEqual(["packages"]);
  });
});
