/**
 * Stackra file contract:
 * Purpose: unit tests of `askForUpload`: it posts the file's bucket, type and size (never its bytes) to the endpoint
 *          with the session cookie, answers the parsed token, URL and headers, and turns a refusal, a malformed answer
 *          and a network failure into an `UploadFailedError`.
 * Boundary: test only; `fetch` is stubbed (it receives one `Request`), so no request leaves the process.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0222 (decision 2); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { RequestTimedOutError, UpstreamUnreachableError } from "@stackra/transport";
import { vi } from "vitest";

import { UploadFailedError } from "#core/errors/upload-failed.error";
import { askForUpload } from "#core/functions/ask-for-upload.function";

const TOKEN = { id: "upl_01jb3m0000000000000000000a" };

const ANSWER = {
  upload: TOKEN,
  url: "https://store.test/uploads/upl_01jb3m0000000000000000000a?X-Amz-Signature=abc",
  headers: { "content-type": "image/png" },
  expiresAt: "2026-10-24T10:00:00.000Z",
};

const FILE = new Blob(["png"], { type: "image/png" });

/** The endpoint, absolute because a `Request` has no page to resolve a relative URL against under Node. */
const ENDPOINT = "https://app.test/api/uploads";

/** How long the ask waits in these tests. */
const TIMEOUT = Duration.seconds(10);

/** A recorded request, in the shape the assertions read. */
interface Recorded {
  readonly url: string;
  readonly init: { method: string; credentials: string; body: string };
}

/** Answers the one `fetch` call with `response`, recording it. */
function stubFetch(response: Response | Error) {
  const calls: Recorded[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) => {
      calls.push({
        url: request.url,
        init: {
          method: request.method,
          credentials: request.credentials,
          body: await request.clone().text(),
        },
      });
      if (response instanceof Error) throw response;
      return response;
    }),
  );
  return calls;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("askForUpload", () => {
  it("posts the bucket, type and size and answers the token, URL and headers", async () => {
    const calls = stubFetch(Response.json(ANSWER));

    expect(await askForUpload(ENDPOINT, FILE, "catalogue.product_images", TIMEOUT)).toEqual({
      upload: TOKEN,
      url: ANSWER.url,
      headers: ANSWER.headers,
    });

    const [ask] = calls;
    expect(calls).toHaveLength(1);
    expect(ask?.url).toBe(ENDPOINT);
    expect(ask?.init.method).toBe("POST");
    expect(ask?.init.credentials).toBe("include");
    expect(JSON.parse(String(ask?.init.body))).toEqual({
      bucket: "catalogue.product_images",
      mediaType: "image/png",
      size: 3,
    });
  });

  it("sends a null bucket for the member's only bucket", async () => {
    const calls = stubFetch(Response.json(ANSWER));
    await askForUpload(ENDPOINT, FILE, null, TIMEOUT);
    expect(JSON.parse(String(calls[0]?.init.body)).bucket).toBeNull();
  });

  it("refuses with the service's refusal code", async () => {
    stubFetch(Response.json({ code: "upload_rejected", category: "validation" }, { status: 400 }));
    const refused = askForUpload(ENDPOINT, FILE, null, TIMEOUT);
    await expect(refused).rejects.toBeInstanceOf(UploadFailedError);
    await expect(refused).rejects.toMatchObject({ status: 400, serviceCode: "upload_rejected" });
  });

  it("refuses an answer that is not an error envelope with no service code", async () => {
    stubFetch(new Response("Bad gateway", { status: 502 }));
    await expect(askForUpload(ENDPOINT, FILE, null, TIMEOUT)).rejects.toMatchObject({
      status: 502,
      serviceCode: null,
    });
  });

  it("refuses a malformed answer instead of trusting it", async () => {
    stubFetch(Response.json({ upload: { id: "../x" }, url: "", headers: {} }));
    await expect(askForUpload(ENDPOINT, FILE, null, TIMEOUT)).rejects.toMatchObject({
      status: 200,
      serviceCode: null,
    });
  });

  it("turns a network failure into status 0, keeping the cause", async () => {
    const offline = new TypeError("Failed to fetch");
    stubFetch(offline);
    const asked = askForUpload(ENDPOINT, FILE, null, TIMEOUT);
    const failure = await asked.catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(UploadFailedError);
    expect(failure).toMatchObject({ status: 0, serviceCode: null });
    // the transport's refusal is the cause, and it holds the network failure
    expect(isRefusal((failure as Error).cause, UpstreamUnreachableError)).toBe(true);
    expect(((failure as Error).cause as Error).cause).toBe(offline);
  });

  it("is refused with status 0 when the service hangs past the timeout it was given", async () => {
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
    const asked = askForUpload(ENDPOINT, FILE, null, Duration.seconds(3)).catch(
      (error: unknown) => error,
    );
    await vi.advanceTimersByTimeAsync(3000);
    const failure = await asked;
    expect(failure).toMatchObject({ status: 0, serviceCode: null });
    expect(isRefusal((failure as Error).cause, RequestTimedOutError)).toBe(true);
  });
});
