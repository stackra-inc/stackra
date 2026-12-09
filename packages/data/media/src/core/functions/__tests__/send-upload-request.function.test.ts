/**
 * Stackra file contract:
 * Purpose: unit tests of `sendUploadRequest`: it answers whatever response arrives, a failed status included, and
 *          turns a request that gets no response into an `UploadFailedError` of status 0 that keeps the cause (the
 *          transport's `upstream_unreachable`, or `request_timed_out` for a hanging upstream, which is refused at
 *          exactly the configured timeout); a request is sent once.
 * Boundary: test only; `fetch` is stubbed (it receives one `Request`), so no request leaves the process, and the
 *           timeout test runs on fake timers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0222 (decision 2); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { RequestTimedOutError, UpstreamUnreachableError } from "@stackra/transport";
import { vi } from "vitest";

import { UploadFailedError } from "#core/errors/upload-failed.error";
import { sendUploadRequest } from "#core/functions/send-upload-request.function";

/** What every test sends with: a name and a short timeout. */
const OPTIONS = { name: "media.test", timeout: Duration.seconds(10) };

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("sendUploadRequest", () => {
  it("sends the request as given and answers the response, a failed status included", async () => {
    const calls: Request[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (request: Request) => {
        calls.push(request);
        return new Response("SignatureDoesNotMatch", { status: 403 });
      }),
    );
    const init: RequestInit = {
      method: "PUT",
      headers: { "content-type": "image/png" },
      body: "png",
    };

    const response = await sendUploadRequest("https://store.test/uploads/upl_1", init, OPTIONS);

    expect(response.status).toBe(403);
    expect(await response.text()).toBe("SignatureDoesNotMatch");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://store.test/uploads/upl_1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("content-type")).toBe("image/png");
  });

  it("sends a request once, even a PUT that the transport could repeat", async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetch);
    await sendUploadRequest(
      "https://store.test/uploads/upl_1",
      { method: "PUT", body: "x" },
      OPTIONS,
    );
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("turns a network failure into status 0, keeping the cause", async () => {
    const offline = new TypeError("Failed to fetch");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw offline;
      }),
    );
    const sent = sendUploadRequest("https://store.test/uploads/upl_1", {}, OPTIONS);
    const failure = await sent.catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(UploadFailedError);
    expect(failure).toMatchObject({ status: 0, serviceCode: null });
    // the transport's refusal is the cause, and it holds the network failure
    expect(isRefusal((failure as Error).cause, UpstreamUnreachableError)).toBe(true);
    expect(((failure as Error).cause as Error).cause).toBe(offline);
  });

  it("is refused with status 0 and RequestTimedOutError as the cause at exactly the configured timeout", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (request: Request) =>
          new Promise((_, reject) => {
            request.signal.addEventListener(
              "abort",
              () => reject(new DOMException("The operation was aborted.", "AbortError")),
              { once: true },
            );
          }),
      ),
    );
    const sent = sendUploadRequest(
      "https://store.test/uploads/upl_1",
      { method: "PUT", body: "x" },
      { name: "media.test", timeout: Duration.seconds(4) },
    ).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(4000);
    const failure = await sent;
    expect(failure).toBeInstanceOf(UploadFailedError);
    expect(failure).toMatchObject({ status: 0, serviceCode: null });
    expect(isRefusal((failure as Error).cause, RequestTimedOutError)).toBe(true);
  });
});
