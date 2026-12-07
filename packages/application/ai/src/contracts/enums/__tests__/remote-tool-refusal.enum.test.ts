/**
 * Stackra file contract:
 * Purpose: unit tests of `RemoteToolRefusal`: it holds exactly its snake_case codes, in order.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0231; wave-3 plan Q14; STA-3540.
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { RemoteToolRefusal } from "#contracts/enums/remote-tool-refusal.enum";

describe("RemoteToolRefusal", () => {
  it("holds the refusal codes", () => {
    expect(Enum.values(RemoteToolRefusal)).toEqual([
      "egress_refused",
      "not_allowed",
      "http_error",
      "protocol_error",
      "server_error",
      "too_large",
      "timeout",
      "unreachable",
    ]);
  });
});
