/**
 * Stackra file contract:
 * Purpose: unit tests of `TusUploaderDriver`: it asks the configured endpoint for a resumable upload, starts it on the
 *          tus server with the service's headers and the file's length, sends the bytes in chunks of
 *          `media.tus.chunkBytes`, and after a failed request pauses, asks the server's offset and resumes from there;
 *          it never repeats the creation, gives up once the pauses run out without progress, and turns every refusal
 *          and malformed answer into an `UploadFailedError`; a hanging creation is refused at `requestTimeout`, and a
 *          hanging `PATCH` chunk ends at the longer `uploadTimeout` and is resumed from the server's offset.
 * Boundary: test only; `fetch` is stubbed (it receives one `Request`), so no request leaves the process, the retry
 *           pauses are 0 ms, and the timeout tests run on fake timers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0222 (decision 2: tus uploads); ADR 0260 (amendment 2026-12-09,
 *                     STA-3923).
 */
import { buildConfig } from "@stackra/config";
import { kindOf } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { RequestTimedOutError, UpstreamUnreachableError } from "@stackra/transport";
import { vi } from "vitest";

import { MediaConfig } from "#config/media.config";
import { TusUploaderDriver } from "#core/drivers/tus-uploader.driver";
import { UploadFailedError } from "#core/errors/upload-failed.error";
import { Uploader } from "#core/ports/uploader.port";

const TOKEN = { id: "upl_01jb3m0000000000000000000a" };

const RESUMABLE = {
  upload: TOKEN,
  url: "https://uploads.test/files/",
  headers: {
    "tus-resumable": "1.0.0",
    "upload-metadata": "upload dXBsXzAxamIzbTAwMDAwMDAwMDAwMDAwMDAwMDBh",
  },
  expiresAt: "2026-10-24T10:00:00.000Z",
};

const LOCATION = "https://uploads.test/files/upl_01jb3m0000000000000000000a+mpu";

/** Stands in for a `fetch` call that never answers, and rejects once the request's signal aborts. */
const HANG = Symbol("hang");

/** What a stubbed `fetch` call does: answer, fail, or hang. */
type Step = Response | Error | typeof HANG;

/** The endpoint asked for a resumable upload, absolute because a `Request` has no page to resolve against. */
const ASK = "https://app.test/api/uploads/create-resumable";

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

/** The tus server's answer to a creation. */
const created = (location = LOCATION) => new Response(null, { status: 201, headers: { location } });

/** The tus server's answer to a `PATCH` or `HEAD` at `offset`. */
const at = (offset: number, status = 204) =>
  new Response(null, { status, headers: { "upload-offset": String(offset) } });

/** A tus uploader sending chunks of `chunkBytes` with `retries` pauses of 0 ms, and the timeouts `timeouts` sets. */
const uploader = (
  chunkBytes = 4,
  retries = 2,
  timeouts: { requestTimeout?: Duration; uploadTimeout?: Duration } = {},
) =>
  new TusUploaderDriver(
    buildConfig(MediaConfig, {
      values: {
        resumableUploadEndpoint: ASK,
        ...timeouts,
        tus: {
          endpoint: RESUMABLE.url,
          chunkBytes,
          retryDelaysMs: Array.from({ length: retries }, () => 0),
        },
      },
    }),
  );

/** A 10-byte video. */
const FILE = new Blob(["0123456789"], { type: "video/mp4" });

/** The headers of a recorded request (none when it was not made). */
const headersOf = (init: Recorded["init"] | undefined): Record<string, string> =>
  init?.headers ?? {};

/** The text of a recorded request body. */
const textOf = async (init: Recorded["init"] | undefined): Promise<string> => init?.body ?? "";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("TusUploaderDriver", () => {
  it("is a driver of Uploader", () => {
    expect(uploader()).toBeInstanceOf(Uploader);
    expect(kindOf(TusUploaderDriver)).toEqual({ kind: "driver", options: { port: Uploader } });
  });

  it("asks for a resumable upload, starts it and sends the bytes in chunks", async () => {
    const calls = stubFetch(Response.json(RESUMABLE), created(), at(4), at(8), at(10));

    expect(await uploader().upload(FILE, "library.videos")).toEqual(TOKEN);

    const [ask, start, ...patches] = calls;
    expect(ask?.url).toBe(ASK);
    expect(ask?.init.method).toBe("POST");
    expect(ask?.init.credentials).toBe("include");
    expect(JSON.parse(String(ask?.init.body))).toEqual({
      bucket: "library.videos",
      mediaType: "video/mp4",
      size: 10,
    });
    expect(start?.url).toBe(RESUMABLE.url);
    expect(start?.init).toMatchObject({
      method: "POST",
      headers: { ...RESUMABLE.headers, "upload-length": "10" },
    });
    // the tus requests carry no cookie of their own: the platform's default, never `include`
    expect(start?.init.credentials).toBe("same-origin");
    expect(
      patches.map((call) => [call.url, call.init.method, headersOf(call.init)["upload-offset"]]),
    ).toEqual([
      [LOCATION, "PATCH", "0"],
      [LOCATION, "PATCH", "4"],
      [LOCATION, "PATCH", "8"],
    ]);
    expect(await Promise.all(patches.map((call) => textOf(call.init)))).toEqual([
      "0123",
      "4567",
      "89",
    ]);
    expect(headersOf(patches[0]?.init)["content-type"]).toBe("application/offset+octet-stream");
  });

  it("asks the configured endpoint", async () => {
    const calls = stubFetch(Response.json(RESUMABLE), created(), at(10));
    const custom = new TusUploaderDriver(
      buildConfig(MediaConfig, {
        values: { resumableUploadEndpoint: "https://api.test/media/uploads/create-resumable" },
      }),
    );
    await custom.upload(FILE, null);
    expect(calls[0]?.url).toBe("https://api.test/media/uploads/create-resumable");
    expect(JSON.parse(String(calls[0]?.init.body)).bucket).toBeNull();
  });

  it("resolves a relative Location against the creation URL", async () => {
    const calls = stubFetch(Response.json(RESUMABLE), created("/files/upl_x+mpu"), at(10));
    await uploader(16).upload(FILE, null);
    expect(calls[2]?.url).toBe("https://uploads.test/files/upl_x+mpu");
  });

  it("resumes from the server's offset after a dropped request", async () => {
    const calls = stubFetch(
      Response.json(RESUMABLE),
      created(),
      at(4),
      new TypeError("network down"),
      at(6, 200),
      at(10),
    );

    expect(await uploader(4).upload(FILE, null)).toEqual(TOKEN);

    expect(calls.slice(2).map((call) => call.init.method)).toEqual([
      "PATCH",
      "PATCH",
      "HEAD",
      "PATCH",
    ]);
    const resumed = calls[5]?.init;
    expect(headersOf(resumed)["upload-offset"]).toBe("6");
    expect(await textOf(resumed)).toBe("6789");
    expect(headersOf(calls[4]?.init)["tus-resumable"]).toBe("1.0.0");
  });

  it.each([409, 423, 429, 460, 500, 503])("retries a %s answer", async (status) => {
    const calls = stubFetch(
      Response.json(RESUMABLE),
      created(),
      new Response(null, { status }),
      at(0, 200),
      at(10),
    );
    expect(await uploader(16).upload(FILE, null)).toEqual(TOKEN);
    expect(calls).toHaveLength(5);
  });

  it("gives up once the pauses run out without progress", async () => {
    const calls = stubFetch(
      Response.json(RESUMABLE),
      created(),
      new Response(null, { status: 503 }),
      at(0, 200),
      new Response(null, { status: 503 }),
      at(0, 200),
      new Response(null, { status: 503 }),
    );
    await expect(uploader(16).upload(FILE, null)).rejects.toMatchObject({
      code: "upload_failed",
      status: 503,
    });
    expect(calls).toHaveLength(7);
  });

  it("gets a fresh set of pauses after progress", async () => {
    const calls = stubFetch(
      Response.json(RESUMABLE),
      created(),
      new Response(null, { status: 503 }),
      at(4, 200),
      at(8),
      new Response(null, { status: 503 }),
      at(8, 200),
      at(10),
    );
    expect(await uploader(4, 1).upload(FILE, null)).toEqual(TOKEN);
    expect(calls).toHaveLength(8);
  });

  it("never repeats the creation: a failed start is a refusal", async () => {
    const calls = stubFetch(Response.json(RESUMABLE), new Response(null, { status: 404 }));
    await expect(uploader().upload(FILE, null)).rejects.toMatchObject({ status: 404 });
    expect(calls).toHaveLength(2);

    const offline = stubFetch(Response.json(RESUMABLE), new TypeError("offline"));
    await expect(uploader().upload(FILE, null)).rejects.toMatchObject({ status: 0 });
    expect(offline).toHaveLength(2);
  });

  it("refuses a hanging creation at exactly requestTimeout, and never repeats it", async () => {
    vi.useFakeTimers();
    const calls = stubFetch(Response.json(RESUMABLE), HANG);
    const failure = uploader(4, 2, { requestTimeout: Duration.seconds(3) })
      .upload(FILE, null)
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(3000);
    const refused = await failure;
    expect(refused).toMatchObject({ code: "upload_failed", status: 0 });
    expect(isRefusal((refused as Error).cause, RequestTimedOutError)).toBe(true);
    expect(calls).toHaveLength(2);
  });

  it("ends a hanging PATCH chunk at uploadTimeout, then asks the server's offset and resumes", async () => {
    // only the timers the transport uses: reading a chunk's body needs the real event loop
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    const calls = stubFetch(Response.json(RESUMABLE), created(), HANG, at(10, 200));
    const uploaded = uploader(16, 2, {
      requestTimeout: Duration.seconds(3),
      uploadTimeout: Duration.seconds(40),
    }).upload(FILE, null);
    // the chunk is sent once the ask and the creation have answered (reading its body takes real event-loop turns)
    await vi.waitFor(() => expect(calls).toHaveLength(3), { timeout: 5000, interval: 5 });
    // still waiting well past the short timeout: a chunk gets the long one
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls.map((call) => call.init.method)).toEqual(["POST", "POST", "PATCH"]);
    await vi.advanceTimersByTimeAsync(40_000);
    expect(await uploaded).toEqual(TOKEN);
    expect(calls.map((call) => call.init.method)).toEqual(["POST", "POST", "PATCH", "HEAD"]);
  });

  it("refuses a start without a Location", async () => {
    stubFetch(Response.json(RESUMABLE), new Response(null, { status: 201 }));
    await expect(uploader().upload(FILE, null)).rejects.toMatchObject({ status: 201 });
  });

  it("refuses a tus answer that is not worth a retry", async () => {
    const calls = stubFetch(
      Response.json(RESUMABLE),
      created(),
      new Response(null, { status: 404 }),
    );
    await expect(uploader().upload(FILE, null)).rejects.toMatchObject({
      status: 404,
      serviceCode: null,
    });
    expect(calls).toHaveLength(3);
  });

  it.each([
    ["a missing offset", new Response(null, { status: 204 })],
    [
      "a malformed offset",
      new Response(null, { status: 204, headers: { "upload-offset": "4.5" } }),
    ],
    ["an offset that does not move", at(0)],
    ["an offset past the file", at(11)],
  ])("refuses %s", async (_name, answer) => {
    stubFetch(Response.json(RESUMABLE), created(), answer);
    await expect(uploader().upload(FILE, null)).rejects.toBeInstanceOf(UploadFailedError);
  });

  it("refuses with the service's refusal code and starts nothing", async () => {
    const calls = stubFetch(
      Response.json({ code: "upload_rejected", category: "validation" }, { status: 400 }),
    );
    await expect(uploader().upload(FILE, null)).rejects.toMatchObject({
      status: 400,
      serviceCode: "upload_rejected",
    });
    expect(calls).toHaveLength(1);
  });

  it("refuses a malformed resumable upload instead of trusting it", async () => {
    const calls = stubFetch(Response.json({ upload: { id: "../x" }, url: "", headers: {} }));
    await expect(uploader().upload(FILE, null)).rejects.toMatchObject({
      status: 200,
      serviceCode: null,
    });
    expect(calls).toHaveLength(1);
  });

  it("turns a network failure of the ask into status 0, keeping the cause", async () => {
    const offline = new TypeError("Failed to fetch");
    stubFetch(offline);
    const failure = await uploader()
      .upload(FILE, null)
      .catch((error: unknown) => error);
    expect(failure).toMatchObject({ code: "upload_failed", status: 0, serviceCode: null });
    // the transport's refusal is the cause, and it holds the network failure
    expect(isRefusal((failure as Error).cause, UpstreamUnreachableError)).toBe(true);
    expect(((failure as Error).cause as Error).cause).toBe(offline);
  });
});
