/**
 * Stackra file contract:
 * Purpose: unit tests of `loadOgFonts` and `OG_FONTS`: every face fetched with its name, weight and style, each URL
 *          fetched once per isolate, a failed fetch thrown (as the catalogued `upstream_refused` or `upstream_failed`)
 *          and retried on the next call, a hanging font host refused with `RequestTimedOutError` at exactly the timeout
 *          it is given (five seconds when none is), and the faces pinned to an exact version. Refusals are checked by
 *          their catalogue code: the module is reloaded per test, and with it its copy of the transport's classes.
 * Boundary: test only; `fetch` is stubbed (it receives one `Request`) and the module is reloaded per test, so the
 *           isolate cache starts empty; the timeout tests run on fake timers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0301 (decision 7); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { OG_FONTS } from "#core/constants/og-fonts.constant";

/** The module under test, fresh for each test. */
async function load() {
  return (await import("#core/functions/load-og-fonts.function")).loadOgFonts;
}

/** A `fetch` that never answers and rejects, as the platform does, once the request's signal aborts. */
function hang() {
  const fetchMock = vi.fn(
    (request: Request) =>
      new Promise<Response>((_, reject) => {
        request.signal.addEventListener(
          "abort",
          () => reject(new DOMException("The operation was aborted.", "AbortError")),
          { once: true },
        );
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("loadOgFonts", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("pins every face to an exact version of a WOFF file", () => {
    for (const face of OG_FONTS) expect(face.url).toMatch(/@\d+\.\d+\.\d+\/files\/.+\.woff$/);
    expect(OG_FONTS.map((face) => `${face.name} ${face.weight}`)).toEqual([
      "Inter 400",
      "Inter 700",
      "Noto Sans Arabic 400",
      "Noto Sans Arabic 700",
    ]);
  });

  it("answers every face with its bytes", async () => {
    const fetchMock = vi.fn(async () => new Response(new Uint8Array([1, 2, 3])));
    vi.stubGlobal("fetch", fetchMock);
    const fonts = await (await load())();
    expect(fonts).toHaveLength(OG_FONTS.length);
    expect(fonts[0]).toMatchObject({ name: "Inter", weight: 400, style: "normal" });
    expect(new Uint8Array(fonts[0]?.data ?? new ArrayBuffer(0))).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("fetches each URL once per isolate", async () => {
    const fetchMock = vi.fn(async () => new Response(new Uint8Array([1])));
    vi.stubGlobal("fetch", fetchMock);
    const loadOgFonts = await load();
    await loadOgFonts();
    await loadOgFonts();
    expect(fetchMock).toHaveBeenCalledTimes(OG_FONTS.length);
  });

  it("throws a refused fetch and tries again on the next call", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      // A fresh Response per call: a body reads once.
      .mockImplementation(async () => new Response(new Uint8Array([1])))
      .mockResolvedValueOnce(new Response(null, { status: 404 }));
    vi.stubGlobal("fetch", fetchMock);
    const loadOgFonts = await load();
    await expect(loadOgFonts()).rejects.toMatchObject({ code: "upstream_refused" });
    await expect(loadOgFonts()).resolves.toHaveLength(OG_FONTS.length);
  });

  it("refuses a hanging font host with RequestTimedOutError at exactly the timeout it is given", async () => {
    vi.useFakeTimers();
    hang();
    const pending = (await load())(Duration.seconds(3)).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(2999);
    let settled = false;
    void pending.then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(settled).toBe(false);
    // a font is a GET, so the transport repeats a timeout once: the second wait ends the call
    await vi.advanceTimersByTimeAsync(1 + 5000 + 3000);
    expect(await pending).toMatchObject({ code: "request_timed_out" });
  });

  it("waits five seconds for a font when no timeout is given", async () => {
    vi.useFakeTimers();
    const fetchMock = hang();
    const pending = (await load())().catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(4999);
    expect(fetchMock.mock.calls.every(([request]) => !request.signal.aborted)).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock.mock.calls[0]?.[0].signal.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(5000 + 5000);
    expect(await pending).toMatchObject({ code: "request_timed_out" });
  });
});
