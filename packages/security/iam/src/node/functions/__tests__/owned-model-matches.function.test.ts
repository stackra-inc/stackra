/**
 * Stackra file contract:
 * Purpose: unit tests of `ownedModelMatches`: the permission's entity segment names the model by its snake_case name
 *          (acronyms too), another model is not narrowed, and a permission without an entity segment narrows every
 *          model.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0208 (amendment of 2026-12-09, STA-3980: the `.own` suffix).
 */
import { describe, expect, it } from "@stackra/testing";

import { ownedModelMatches } from "#node/functions/owned-model-matches.function";

describe(ownedModelMatches, () => {
  it("matches the model the entity segment names", () => {
    expect(ownedModelMatches("support.ticket.read", "Ticket")).toBe(true);
    expect(ownedModelMatches("messages.inbox_message.read", "InboxMessage")).toBe(true);
    expect(ownedModelMatches("crm.api_key.read", "APIKey")).toBe(true);
  });

  it("leaves another model alone", () => {
    expect(ownedModelMatches("support.ticket.read", "Category")).toBe(false);
  });

  it("narrows every model when the permission has no entity segment", () => {
    expect(ownedModelMatches("people.read", "Person")).toBe(true);
  });
});
