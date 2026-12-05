/**
 * Stackra file contract:
 * Purpose: unit tests of `createTicketSigner`: a minted ticket redeems once for its caller and thread; a second use, an
 *          expired ticket, another thread, a forged signature or a malformed ticket redeems nothing.
 * Boundary: test only; the claim is a memory set.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (the sign-in ticket, amendment of 2026-12-05).
 */
import { describe, expect, it } from "@stackra/testing";

import { createTicketSigner } from "#server/functions/create-ticket-signer.function";
import { kit } from "#server/functions/__tests__/assistant-server.fixture";

const { HUMAN, memoryClaim, NOW, ticketKey } = kit;

describe(createTicketSigner, () => {
  it("redeems a ticket once, for its caller and thread", async () => {
    const signer = createTicketSigner({ key: await ticketKey(), claim: memoryClaim() }, () => NOW);
    const ticket = await signer.mint({ actor: HUMAN }, "cnv_1");
    expect(ticket).toMatch(/^v1\.[\w-]+\.[\w-]+$/);
    expect(await signer.redeem(ticket, "cnv_2")).toBeUndefined();
    expect(await signer.redeem(ticket, "cnv_1")).toEqual({ actor: HUMAN });
    expect(await signer.redeem(ticket, "cnv_1")).toBeUndefined();
  });

  it("refuses an expired, forged or malformed ticket", async () => {
    let now = NOW;
    const key = await ticketKey();
    const signer = createTicketSigner({ key, claim: memoryClaim() }, () => now);
    const expired = await signer.mint({ actor: HUMAN }, null);
    now = new Date(NOW.getTime() + 61_000);
    expect(await signer.redeem(expired, null)).toBeUndefined();
    const other = createTicketSigner({ key: await ticketKey(), claim: memoryClaim() }, () => now);
    expect(await signer.redeem(await other.mint({ actor: HUMAN }, null), null)).toBeUndefined();
    expect(await signer.redeem("v1.not-json.sig", null)).toBeUndefined();
    expect(await signer.redeem("v2.a.b", null)).toBeUndefined();
    expect(await signer.redeem("x".repeat(3000), null)).toBeUndefined();
  });
});
