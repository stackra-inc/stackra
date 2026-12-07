/**
 * Stackra file contract:
 * Purpose: unit tests of `askForUpload`: it posts the file's bucket, type and size (never its bytes) to the endpoint
 *          with the session cookie, answers the parsed token, URL and headers, and turns a refusal, a malformed answer
 *          and a network failure into an `UploadFailedError`.
 * Boundary: test only; `fetch` is stubbed, so no request leaves the process.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0222 (decision 2).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";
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

/** Answers the one `fetch` call with `response`, recording it. */
function stubFetch(response: Response | Error) {
  const calls: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      if (response instanceof Error) throw response;
      return response;
    }),
  );
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("askForUpload", () => {
  it("posts the bucket, type and size and answers the token, URL and headers", async () => {
    const calls = stubFetch(Response.json(ANSWER));

    expect(await askForUpload("/api/uploads", FILE, "catalogue.product_images")).toEqual({
      upload: TOKEN,
      url: ANSWER.url,
      headers: ANSWER.headers,
    });

    const [ask] = calls;
    expect(calls).toHaveLength(1);
    expect(ask?.url).toBe("/api/uploads");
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
    await askForUpload("/api/uploads", FILE, null);
    expect(JSON.parse(String(calls[0]?.init.body)).bucket).toBeNull();
  });

  it("refuses with the service's refusal code", async () => {
    stubFetch(Response.json({ code: "upload_rejected", category: "validation" }, { status: 400 }));
    const refused = askForUpload("/api/uploads", FILE, null);
    await expect(refused).rejects.toBeInstanceOf(UploadFailedError);
    await expect(refused).rejects.toMatchObject({ status: 400, serviceCode: "upload_rejected" });
  });

  it("refuses an answer that is not an error envelope with no service code", async () => {
    stubFetch(new Response("Bad gateway", { status: 502 }));
    await expect(askForUpload("/api/uploads", FILE, null)).rejects.toMatchObject({
      status: 502,
      serviceCode: null,
    });
  });

  it("refuses a malformed answer instead of trusting it", async () => {
    stubFetch(Response.json({ upload: { id: "../x" }, url: "", headers: {} }));
    await expect(askForUpload("/api/uploads", FILE, null)).rejects.toMatchObject({
      status: 200,
      serviceCode: null,
    });
  });

  it("turns a network failure into status 0, keeping the cause", async () => {
    const offline = new TypeError("Failed to fetch");
    stubFetch(offline);
    const asked = askForUpload("/api/uploads", FILE, null);
    const failure = await asked.catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(UploadFailedError);
    expect(failure).toMatchObject({ status: 0, serviceCode: null });
    expect((failure as Error).cause).toBe(offline);
  });
});
