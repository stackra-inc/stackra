/**
 * Stackra file contract:
 * Purpose: unit tests of `sendToAuthority`: a response of any status comes back as it is; a transport that throws
 *          because nothing came back becomes a retryable `FiscalAuthorityUnavailableError` (status 0) with the
 *          original error as `cause`; an unavailable refusal the transport threw itself passes through.
 * Boundary: test only; the transport is the fake of `#testing`, the request a sample.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0364 (decisions 3 and 4).
 */
import { isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import type { TransportRequest } from "#contracts/types/transport-request.type";
import { FiscalAuthorityUnavailableError } from "#core/errors/fiscal-authority-unavailable.error";
import { sendToAuthority } from "#core/functions/send-to-authority.function";
import { FiscalTransportFake } from "#testing/fiscal-transport.fake";

const request: TransportRequest = {
  method: "POST",
  url: "https://authority.test/submit",
  credential: "unit_1",
  headers: {},
  body: "<Invoice>secret body</Invoice>",
};

describe("sendToAuthority", () => {
  it("returns the transport's response of any status", async () => {
    const answer = { status: 503, headers: {}, body: "" };
    expect(await sendToAuthority(FiscalTransportFake.answering(answer), request, "d")).toBe(answer);
  });

  it("turns a thrown network error into a retryable unavailable refusal with the cause", async () => {
    const network = new TypeError("fetch failed");
    const transport = FiscalTransportFake.answering();
    transport.send = async () => {
      throw network;
    };
    try {
      await sendToAuthority(transport, request, "d");
      expect.unreachable();
    } catch (error) {
      expect(isRefusal(error, FiscalAuthorityUnavailableError)).toBe(true);
      const refusal = error as FiscalAuthorityUnavailableError;
      expect(refusal.details).toEqual({ driver: "d", status: 0 });
      expect(refusal.retryable).toBe(true);
      expect(refusal.cause).toBe(network);
      expect(JSON.stringify(refusal.toEnvelope())).not.toContain("secret body");
    }
  });

  it("passes an unavailable refusal from the transport through unchanged", async () => {
    const refused = FiscalAuthorityUnavailableError.create({ driver: "host", status: 503 });
    const transport = FiscalTransportFake.answering();
    transport.send = async () => {
      throw refused;
    };
    await expect(sendToAuthority(transport, request, "d")).rejects.toBe(refused);
  });
});
