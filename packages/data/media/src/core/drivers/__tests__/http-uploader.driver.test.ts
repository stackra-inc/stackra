/**
 * Stackra file contract:
 * Purpose: unit tests of `HttpUploaderDriver`: it asks the configured endpoint for a signed upload with the file's
 *          bucket, type and size, puts the bytes to the signed URL with the signed headers, returns the token, and
 *          turns every refusal, malformed answer, network failure and hang into an `UploadFailedError`; the endpoint
 *          call is refused at `requestTimeout` and the signed `PUT` at the longer `uploadTimeout`.
 * Boundary: test only; `fetch` is stubbed (it receives one `Request`), so no request leaves the process, and the
 *           timeout tests run on fake timers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0222 (decision 2); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { buildConfig } from "@stackra/config";
import { kindOf } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { RequestTimedOutError, UpstreamUnreachableError } from "@stackra/transport";
import { vi } from "vitest";

import { MediaConfig } from "#config/media.config";
import { HttpUploaderDriver } from "#core/drivers/http-uploader.driver";
import { UploadFailedError } from "#core/errors/upload-failed.error";
import { Uploader } from "#core/ports/uploader.port";

const TOKEN = { id: "upl_01jb3m0000000000000000000a" };

const SIGNED = {
  upload: TOKEN,
  url: "https://store.test/uploads/upl_01jb3m0000000000000000000a?X-Amz-Signature=abc",
  method: "PUT",
  headers: { "content-type": "image/png", "x-amz-meta-bucket": "catalogue.product_images" },
  expiresAt: "2026-10-24T10:00:00.000Z",
};

/** Stands in for a `fetch` call that never answers, and rejects once the request's signal aborts. */
const HANG = Symbol("hang");

/** What a stubbed `fetch` call does: answer, fail, or hang. */
type Step = Response | Error | typeof HANG;

/** The endpoint, absolute because a `Request` has no page to resolve a relative URL against under Node. */
const ENDPOINT = "https://app.test/api/uploads";

/** A recorded request, in the shape the assertions read. */
interface Recorded {
  readonly url: string;
  readonly init: {
    method: string;
    credentials: string;
    headers: Record<string, string>;
    body: string;
  };
}

/** Answers each `fetch` call with the next of `responses`, recording every call. */
function stubFetch(...responses: Step[]) {
  const calls: Recorded[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) => {
      calls.push({
        url: request.url,
        init: {
          method: request.method,
          credentials: request.credentials,
          headers: Object.fromEntries(request.headers),
          body: await request.clone().text(),
        },
      });
      const next = responses.shift();
      if (next === HANG)
        return new Promise<Response>((_, reject) => {
          request.signal.addEventListener(
            "abort",
            () => reject(new DOMException("The operation was aborted.", "AbortError")),
            { once: true },
          );
        });
      if (next === undefined || next instanceof Error) throw next ?? new Error("no answer");
      return next;
    }),
  );
  return calls;
}

/** An uploader asking the test endpoint, with the timeouts `timeouts` sets. */
const uploader = (timeouts: { requestTimeout?: Duration; uploadTimeout?: Duration } = {}) =>
  new HttpUploaderDriver(
    buildConfig(MediaConfig, { values: { uploadEndpoint: ENDPOINT, ...timeouts } }),
  );

const FILE = new Blob(["png"], { type: "image/png" });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("HttpUploaderDriver", () => {
  it("is a driver of Uploader", () => {
    expect(uploader()).toBeInstanceOf(Uploader);
    expect(kindOf(HttpUploaderDriver)).toEqual({ kind: "driver", options: { port: Uploader } });
  });

  it("asks for a signed upload, puts the bytes there and returns the token", async () => {
    const calls = stubFetch(Response.json(SIGNED), new Response(null, { status: 200 }));

    expect(await uploader().upload(FILE, "catalogue.product_images")).toEqual(TOKEN);

    const [ask, put] = calls;
    expect(ask?.url).toBe(ENDPOINT);
    expect(ask?.init.method).toBe("POST");
    expect(ask?.init.credentials).toBe("include");
    expect(JSON.parse(String(ask?.init.body))).toEqual({
      bucket: "catalogue.product_images",
      mediaType: "image/png",
      size: 3,
    });
    expect(put?.url).toBe(SIGNED.url);
    expect(put?.init).toMatchObject({ method: "PUT", headers: SIGNED.headers, body: "png" });
  });

  it("sends a null bucket for the member's only bucket", async () => {
    const calls = stubFetch(Response.json(SIGNED), new Response(null, { status: 200 }));
    await uploader().upload(FILE, null);
    expect(JSON.parse(String(calls[0]?.init.body)).bucket).toBeNull();
  });

  it("asks the configured endpoint", async () => {
    const calls = stubFetch(Response.json(SIGNED), new Response(null, { status: 200 }));
    const custom = new HttpUploaderDriver(
      buildConfig(MediaConfig, { values: { uploadEndpoint: "https://api.test/commerce/uploads" } }),
    );
    await custom.upload(FILE, null);
    expect(calls[0]?.url).toBe("https://api.test/commerce/uploads");
  });

  it("refuses with the service's refusal code and puts nothing", async () => {
    const calls = stubFetch(
      Response.json({ code: "upload_rejected", category: "validation" }, { status: 400 }),
    );
    const refused = uploader().upload(FILE, null);
    await expect(refused).rejects.toBeInstanceOf(UploadFailedError);
    await expect(refused).rejects.toMatchObject({ status: 400, serviceCode: "upload_rejected" });
    expect(calls).toHaveLength(1);
  });

  it("refuses an answer that is not an error envelope with no service code", async () => {
    stubFetch(new Response("Bad gateway", { status: 502 }));
    await expect(uploader().upload(FILE, null)).rejects.toMatchObject({
      status: 502,
      serviceCode: null,
    });
  });

  it("refuses a malformed signed upload instead of trusting it", async () => {
    const calls = stubFetch(Response.json({ upload: { id: "../x" }, url: "", headers: {} }));
    await expect(uploader().upload(FILE, null)).rejects.toMatchObject({
      status: 200,
      serviceCode: null,
    });
    expect(calls).toHaveLength(1);
  });

  it("refuses when the store refuses the bytes", async () => {
    stubFetch(Response.json(SIGNED), new Response("SignatureDoesNotMatch", { status: 403 }));
    await expect(uploader().upload(FILE, null)).rejects.toMatchObject({
      code: "upload_failed",
      status: 403,
    });
  });

  it("turns a network failure into status 0, keeping the cause", async () => {
    const offline = new TypeError("Failed to fetch");
    stubFetch(offline);
    const failure = await uploader()
      .upload(FILE, null)
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(UploadFailedError);
    expect(failure).toMatchObject({ status: 0, serviceCode: null });
    // the transport's refusal is the cause, and it holds the network failure
    expect(isRefusal((failure as Error).cause, UpstreamUnreachableError)).toBe(true);
    expect(((failure as Error).cause as Error).cause).toBe(offline);
  });

  it("refuses the endpoint call at exactly requestTimeout and puts nothing", async () => {
    vi.useFakeTimers();
    const calls = stubFetch(HANG);
    const failure = uploader({ requestTimeout: Duration.seconds(3) })
      .upload(FILE, null)
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(3000);
    expect(await failure).toMatchObject({ code: "upload_failed", status: 0 });
    expect(calls).toHaveLength(1);
  });

  it("gives the signed PUT the longer uploadTimeout: it is still waiting at requestTimeout and refused at uploadTimeout", async () => {
    // only the timers the transport uses: reading the file's body needs the real event loop
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    stubFetch(Response.json(SIGNED), HANG);
    const failure = uploader({
      requestTimeout: Duration.seconds(3),
      uploadTimeout: Duration.seconds(30),
    })
      .upload(FILE, null)
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(29_999);
    let settled = false;
    void failure.then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const refused = await failure;
    expect(refused).toMatchObject({ code: "upload_failed", status: 0 });
    expect(isRefusal((refused as Error).cause, RequestTimedOutError)).toBe(true);
  });
});
