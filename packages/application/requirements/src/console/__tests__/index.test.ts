/**
 * Stackra file contract:
 * Purpose: the export test of the `./console` entry of @stackra/requirements: the stand-in barrel exports exactly its
 *          values, `register` among them for the console's surface bundle.
 * Boundary: test only; type-only exports are checked by typecheck. `@stackra/ui/react` is stubbed, so the test needs no
 *           DOM.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decision 15).
 */
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import * as entry from "#console/index";

vi.mock("@stackra/ui/react", () => ({ RequirementsCenter: () => null }));

describe("@stackra/requirements/console", () => {
  it("exports exactly its values", () => {
    expect(Object.keys(entry).sort()).toEqual([
      "REQUIREMENTS_NAV_LABELS",
      "RequirementsCenterPage",
      "register",
      "requirementsApiOf",
    ]);
  });
});
