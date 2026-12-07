/**
 * Stackra file contract:
 * Purpose: unit tests of `sendUploadRequest`: it answers whatever response arrives, a failed status included, and
 *          turns a request that gets no response into an `UploadFailedError` of status 0 that keeps the cause.
 * Boundary: test only; `fetch` is stubbed, so no request leaves the process.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0222 (decision 2).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { UploadFailedError } from "#core/errors/upload-failed.error";
import { sendUploadRequest } from "#core/functions/send-upload-request.function";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("sendUploadRequest", () => {
  it("sends the request as given and answers the response, a failed status included", async () => {
    const refused = new Response("SignatureDoesNotMatch", { status: 403 });
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        return refused;
      }),
    );
    const init: RequestInit = { method: "PUT", headers: { "content-type": "image/png" } };

    expect(await sendUploadRequest("https://store.test/uploads/upl_1", init)).toBe(refused);
    expect(calls).toEqual([{ url: "https://store.test/uploads/upl_1", init }]);
  });

  it("turns a network failure into status 0, keeping the cause", async () => {
    const offline = new TypeError("Failed to fetch");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw offline;
      }),
    );
    const sent = sendUploadRequest("https://store.test/uploads/upl_1", {});
    const failure = await sent.catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(UploadFailedError);
    expect(failure).toMatchObject({ status: 0, serviceCode: null });
    expect((failure as Error).cause).toBe(offline);
  });
});
