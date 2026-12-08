/**
 * Stackra file contract:
 * Purpose: unit tests of `playServiceAccountEmail`: the publishing service account's e-mail from its two ids, and the
 *          refusal of ids Google would not accept, naming each.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0439 (decision 8); STA-3666.
 */
import { describe, expect, it } from "@stackra/testing";

import { MobileInfraInvalidError } from "#core/errors/mobile-infra-invalid.error";
import { playServiceAccountEmail } from "#core/functions/play-service-account-email.function";

describe("playServiceAccountEmail", () => {
  it("builds the service account's e-mail", () => {
    expect(playServiceAccountEmail({ accountId: "publisher", projectId: "acme-publish" })).toBe(
      "publisher@acme-publish.iam.gserviceaccount.com",
    );
  });

  it("names every id Google would refuse", () => {
    let caught: unknown;
    try {
      playServiceAccountEmail({ accountId: "Pub", projectId: "acme_publish-" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(MobileInfraInvalidError);
    expect((caught as MobileInfraInvalidError).issues.map((issue) => issue.path)).toEqual([
      "accountId",
      "projectId",
    ]);
  });
});
