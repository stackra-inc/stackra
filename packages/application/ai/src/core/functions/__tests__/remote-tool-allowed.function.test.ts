/**
 * Stackra file contract:
 * Purpose: unit tests of `remoteToolAllowed`: an exact name, a `prefix*` pattern and `*` grant; anything else, an empty
 *          allow-list and an empty name do not; names are compared case-sensitively.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0100 (decision 4); wave-3 plan Q14; STA-3540.
 */
import { describe, expect, it } from "@stackra/testing";

import { remoteToolAllowed } from "#core/functions/remote-tool-allowed.function";

describe(remoteToolAllowed, () => {
  it("grants an exact name, a prefix pattern and the wildcard", () => {
    const server = { allowTools: ["search", "issues_*"] };
    expect(remoteToolAllowed(server, "search")).toBe(true);
    expect(remoteToolAllowed(server, "issues_create")).toBe(true);
    expect(remoteToolAllowed(server, "issues_")).toBe(true);
    expect(remoteToolAllowed({ allowTools: ["*"] }, "anything")).toBe(true);
  });

  it("grants nothing else", () => {
    const server = { allowTools: ["search", "issues_*"] };
    expect(remoteToolAllowed(server, "delete_repo")).toBe(false);
    expect(remoteToolAllowed(server, "Search")).toBe(false);
    expect(remoteToolAllowed(server, "search_all")).toBe(false);
    expect(remoteToolAllowed(server, "")).toBe(false);
    expect(remoteToolAllowed({ allowTools: [] }, "search")).toBe(false);
    expect(remoteToolAllowed({ allowTools: ["*"] }, "")).toBe(false);
  });
});
