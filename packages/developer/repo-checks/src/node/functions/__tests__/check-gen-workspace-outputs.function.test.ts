/**
 * Stackra file contract:
 * Purpose: unit tests of `checkGenWorkspaceOutputs`: a root gen task that lists every member output of `gen` passes;
 *          each one it leaves out is one finding (the STA-4012 case: `stackra-encore/**`); negated and package-only
 *          outputs need no member glob; a missing task or turbo.jsonc needs nothing.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: STA-4012; ADR 0022 (test placement).
 */
import { describe, expect, it } from "@stackra/testing";

import { checkGenWorkspaceOutputs } from "#node/functions/check-gen-workspace-outputs.function";

describe("checkGenWorkspaceOutputs", () => {
  it("passes a root gen task that lists every member output of gen", () => {
    const turbo = `{
      // the package-only entity list and a negated glob need no member glob
      "tasks": {
        "//#gen:workspace": {
          "outputs": [
            "{apps,services,workers}/*/.stackra/**",
            "{apps,services,workers}/*/stackra-encore/**",
            "packages/*/*/src/node/entities.gen.ts",
          ],
        },
        "gen": { "outputs": [".stackra/**", "stackra-encore/**", "src/node/entities.gen.ts", "!.stackra/cache/**"] },
      },
    }`;
    expect(checkGenWorkspaceOutputs(turbo)).toEqual([]);
  });

  it("reports each member output the root task leaves out, the engine tree among them", () => {
    const turbo = `{
      "tasks": {
        "//#gen:workspace": { "outputs": ["{apps,services,workers}/*/.stackra/**"] },
        "gen": { "outputs": [".stackra/**", "stackra-encore/**", "encore.app"] },
      },
    }`;
    const findings = checkGenWorkspaceOutputs(turbo);
    expect(findings).toHaveLength(2);
    expect(findings[0]).toContain('"{apps,services,workers}/*/stackra-encore/**"');
    expect(findings[1]).toContain('"{apps,services,workers}/*/encore.app"');
  });

  it("needs nothing without either task or without a turbo.jsonc", () => {
    expect(checkGenWorkspaceOutputs('{ "tasks": { "gen": { "outputs": ["x"] } } }')).toEqual([]);
    expect(checkGenWorkspaceOutputs(undefined)).toEqual([]);
  });
});
