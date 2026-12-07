/**
 * Stackra file contract:
 * Purpose: unit tests of `githubRepositoryOf`: a root runway's `providers.github` comes back as written, and a root
 *          runway with no `providers` (the starter's minimal profile) or no `providers.github` is refused with the
 *          one line that names the block to add, never a TypeError (STA-3462, R8).
 * Boundary: test only; plain objects, no file and no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352; STA-3462.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { githubRepositoryOf } from "#node/functions/github-repository-of.function";

describe(githubRepositoryOf, () => {
  /** The block a deploy or `runway status` reads, unchanged. */
  it("returns the root runway's providers.github", () => {
    const github = { org: "acme", repo: "platform", environments: { "prod-approval": {} } };

    expect(githubRepositoryOf({ providers: { github } })).toBe(github);
  });

  /** The minimal starter's root runway has no providers at all. */
  it("refuses a root runway with no providers", () => {
    expect(() => githubRepositoryOf({})).toThrow(RunwayUnresolvedError);
    expect(() => githubRepositoryOf({})).toThrow(
      "runway.yaml names no providers.github repository",
    );
  });

  /** Other providers without a GitHub block are refused the same way. */
  it("refuses a root runway whose providers name no github block", () => {
    expect(() => githubRepositoryOf({ providers: {} })).toThrow(
      "runway.yaml names no providers.github repository",
    );
  });
});
