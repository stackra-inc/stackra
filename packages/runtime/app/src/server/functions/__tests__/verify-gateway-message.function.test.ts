/**
 * Stackra file contract:
 * Purpose: unit tests of `verifyGatewayMessage` and `signGatewayMessage` (STA-3827): a message the product API gateway
 *          signed verifies under either active key; it is refused with an unknown key, a changed method, path, payload
 *          or label, a timestamp outside the window either side, a missing or malformed nonce or signature, and when
 *          no key is active; a verified nonce is claimed, so the same message is refused the second time, and an
 *          unsigned one never reaches the store.
 * Boundary: test only; real Web Crypto and the memory key and nonce drivers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0209 (amendment of 2026-12-09); ADR 0437 (decision 4); STA-3827.
 */
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { GatewayHeader } from "#contracts/enums/gateway-header.enum";
import { GATEWAY_CALL } from "#core/constants/gateway-call.constant";
import { signGatewayMessage } from "#core/functions/sign-gateway-message.function";
import { MemoryEdgeNonceStoreDriver } from "#server/drivers/memory-edge-nonce-store.driver";
import { MemoryEdgeSigningKeysDriver } from "#server/drivers/memory-edge-signing-keys.driver";
import { verifyGatewayMessage } from "#server/functions/verify-gateway-message.function";

const message = {
  label: GATEWAY_CALL.labels.actor,
  method: "POST",
  path: "/invoices?draft=1",
  payload: "eyJhY3RvciI6e319",
};

let next = 0;

/** Headers the gateway sends with `message` signed under `key`. */
async function signed(
  options: { key?: string; timestamp?: number; nonce?: string; signature?: string } = {},
): Promise<Headers> {
  const timestamp = options.timestamp ?? Math.floor(Date.now() / 1000);
  const nonce = options.nonce ?? `nonce-${String((next += 1)).padStart(12, "0")}`;
  const signature =
    options.signature ??
    (await signGatewayMessage({ ...message, timestamp, nonce }, options.key ?? "new-key"));
  return new Headers({
    [GatewayHeader.Timestamp]: String(timestamp),
    [GatewayHeader.Nonce]: nonce,
    [GatewayHeader.Signature]: signature,
  });
}

/** The trust of a service with both keys of a rotation active. */
function trust(secrets: string[] = ["new-key", "old-key"]) {
  const keys = new MemoryEdgeSigningKeysDriver();
  keys.secrets = secrets;
  return { keys, nonces: new MemoryEdgeNonceStoreDriver(), maxAge: 60 };
}

describe("verifyGatewayMessage", () => {
  it("accepts a message signed with either active key", async () => {
    expect(await verifyGatewayMessage(await signed(), message, trust())).toBe(true);
    expect(await verifyGatewayMessage(await signed({ key: "old-key" }), message, trust())).toBe(
      true,
    );
  });

  it("refuses an unknown key and every message when no key is active", async () => {
    expect(await verifyGatewayMessage(await signed({ key: "other" }), message, trust())).toBe(
      false,
    );
    expect(await verifyGatewayMessage(await signed(), message, trust([]))).toBe(false);
  });

  it("refuses a message whose label, method, path or payload changed", async () => {
    for (const change of [
      { label: GATEWAY_CALL.labels.admit },
      { method: "DELETE" },
      { path: "/invoices?draft=0" },
      { payload: "eyJhY3RvciI6MX0" },
    ])
      expect(await verifyGatewayMessage(await signed(), { ...message, ...change }, trust())).toBe(
        false,
      );
  });

  it("refuses a timestamp outside the window either side", async () => {
    const now = Math.floor(Date.now() / 1000);
    for (const timestamp of [now - 61, now + 61])
      expect(await verifyGatewayMessage(await signed({ timestamp }), message, trust())).toBe(false);
  });

  it("refuses a missing or malformed nonce or signature", async () => {
    const headers = await signed();
    headers.delete(GatewayHeader.Signature);
    expect(await verifyGatewayMessage(headers, message, trust())).toBe(false);
    expect(await verifyGatewayMessage(await signed({ nonce: "short" }), message, trust())).toBe(
      false,
    );
    expect(await verifyGatewayMessage(await signed({ signature: "x" }), message, trust())).toBe(
      false,
    );
  });

  it("claims the nonce once the signature verified, so a replay is refused", async () => {
    const shared = trust();
    const headers = await signed();
    expect(await verifyGatewayMessage(headers, message, shared)).toBe(true);
    expect(await verifyGatewayMessage(headers, message, shared)).toBe(false);
  });

  it("never claims the nonce of a message that does not verify", async () => {
    const shared = trust();
    const claim = vi.spyOn(shared.nonces, "claim");
    await verifyGatewayMessage(await signed({ key: "other" }), message, shared);
    expect(claim).not.toHaveBeenCalled();
  });
});
