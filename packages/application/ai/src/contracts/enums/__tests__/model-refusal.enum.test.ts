/**
 * Stackra file contract:
 * Purpose: unit tests of `ModelRefusal`: it holds exactly its snake_case codes, in order.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0231; STA-3962.
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { ModelRefusal } from "#contracts/enums/model-refusal.enum";

describe("ModelRefusal", () => {
  it("holds the refusal codes", () => {
    expect(Enum.values(ModelRefusal)).toEqual(["provider_unavailable", "provider_refused"]);
  });
});
