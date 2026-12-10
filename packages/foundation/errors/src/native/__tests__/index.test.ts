/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./native` entry: it exports its handler installer and nothing else.
 * Boundary: test only; imports the stand-in barrel through its `#native` alias.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0294 (decision 15).
 */
import { describe, expect, it } from "@stackra/testing";

import * as entry from "#native/index";

describe("@stackra/errors/native", () => {
  it("exports exactly its installer", () => {
    expect(Object.keys(entry)).toEqual(["installNativeErrorHandlers"]);
  });
});
