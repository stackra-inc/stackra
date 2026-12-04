/**
 * Stackra file contract:
 * Purpose: unit tests of `isCi`: each common CI service's variable marks a CI job on its own (Azure's `TF_BUILD` and
 *          Jenkins's `JENKINS_URL` set no `CI`), `STACKRA_CI` covers any other runner, `CI=false` still counts (the
 *          strict side), and an empty environment is a developer machine.
 * Boundary: test only; pure, over plain objects.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); front-door review of 2026-12-04 (L1).
 */
import { describe, expect, it } from "vitest";

import { CI_VARIABLES } from "#node/constants/ci-variables.constant";
import { isCi } from "#node/functions/is-ci.function";

describe("isCi", () => {
  it("is true for each CI variable alone, CI=false included, and false for none", () => {
    for (const name of CI_VARIABLES) expect(isCi({ [name]: "1" }), name).toBe(true);
    expect(isCi({ TF_BUILD: "True" })).toBe(true);
    expect(isCi({ CI: "false" })).toBe(true);
    expect(isCi({ CI: "" })).toBe(false);
    expect(isCi({})).toBe(false);
  });
});
