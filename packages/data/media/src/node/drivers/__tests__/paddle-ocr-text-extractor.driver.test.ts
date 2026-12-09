/**
 * Stackra file contract:
 * Purpose: unit tests of `PaddleOcrTextExtractorDriver`: the request it posts (base64 file, fileType, endpoint), the
 *          recorded Arabic reply read in logical order with the languages found, and every refusal (media type, size,
 *          a language the service does not read, a service error: the catalogued `upstream_failed` for a 5xx and
 *          `upstream_refused` for another 4xx, never carrying the file, and the service's own message for a 2xx that
 *          reports an error code); a hanging service is refused with `RequestTimedOutError` at exactly
 *          `media.ocr.timeoutMs`.
 * Boundary: test only; `fetch` is stubbed with the recorded fixture (it receives one `Request`), so no request
 *           leaves the process, and the timeout test runs on fake timers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0192; R3-SO-13; STA-789; ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { buildConfig } from "@stackra/config";
import { kindOf } from "@stackra/container";
import { isRefusal } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import {
  RequestTimedOutError,
  UpstreamFailedError,
  UpstreamRefusedError,
} from "@stackra/transport";
import { vi } from "vitest";

import { MediaConfig } from "#config/media.config";
import { TextExtractor } from "#contracts/ports/text-extractor.port";
import { PADDLE_OCR_INVOICE } from "#node/drivers/__tests__/paddle-ocr.fixture";
import { PaddleOcrTextExtractorDriver } from "#node/drivers/paddle-ocr-text-extractor.driver";

const ENDPOINT = "http://ocr.ksa.internal/ocr";

/** The driver against the in-region service, reading at most `maxBytes`. */
function extractor(maxBytes = 1024): PaddleOcrTextExtractorDriver {
  return new PaddleOcrTextExtractorDriver(
    buildConfig(MediaConfig, {
      values: { ocr: { endpoint: ENDPOINT, languages: ["ar", "en"], maxBytes, timeoutMs: 5000 } },
    }),
  );
}

/** Stubs `fetch` to answer `body` with `status`. */
function serve(body: unknown, status = 200) {
  const fetch = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("PaddleOcrTextExtractorDriver", () => {
  it("is a driver of TextExtractor", () => {
    expect(extractor()).toBeInstanceOf(TextExtractor);
    expect(kindOf(PaddleOcrTextExtractorDriver)).toEqual({
      kind: "driver",
      options: { port: TextExtractor },
    });
  });

  it("posts the scan to the in-region service and reads it in logical order", async () => {
    const fetch = serve(PADDLE_OCR_INVOICE);
    const result = await extractor().extract(new Uint8Array([1, 2, 3]), "image/JPEG", ["ar", "en"]);
    expect(result).toEqual({ text: "فاتورة ضريبية\nالإجمالي 1,150.00", languages: ["ar"] });
    const request = fetch.mock.calls[0] as unknown as [Request];
    expect(request[0].url).toBe(ENDPOINT);
    expect(await request[0].json()).toEqual({
      file: "AQID",
      fileType: 1,
      visualize: false,
    });
  });

  it("sends a PDF as fileType 0", async () => {
    const fetch = serve(PADDLE_OCR_INVOICE);
    await extractor().extract(new Uint8Array(1), "application/pdf", ["ar"]);
    const [request] = fetch.mock.calls[0] as unknown as [Request];
    expect(await request.json()).toMatchObject({ fileType: 0 });
  });

  it("refuses what the service does not read, without calling it", async () => {
    const fetch = serve(PADDLE_OCR_INVOICE);
    const bytes = new Uint8Array(1);
    await expect(extractor().extract(bytes, "text/plain", ["ar"])).rejects.toBeInstanceOf(
      RangeError,
    );
    await expect(
      extractor(1).extract(new Uint8Array(2), "image/png", ["ar"]),
    ).rejects.toBeInstanceOf(RangeError);
    await expect(extractor().extract(bytes, "image/png", ["ar", "zh"])).rejects.toThrow(/zh/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("refuses a 5xx as upstream_failed and another 4xx as upstream_refused, without the file", async () => {
    serve({ logId: "x", errorCode: 500, errorMsg: "Internal Server Error" }, 500);
    const failed = await extractor()
      .extract(new Uint8Array(1), "image/png", ["ar"])
      .catch((error: unknown) => error);
    expect(isRefusal(failed, UpstreamFailedError)).toBe(true);
    expect(JSON.stringify(failed)).not.toContain("AQ");
    vi.unstubAllGlobals();
    serve({ logId: "x", errorCode: 422, errorMsg: "Unsupported" }, 422);
    expect(
      isRefusal(
        await extractor()
          .extract(new Uint8Array(1), "image/png", ["ar"])
          .catch((error: unknown) => error),
        UpstreamRefusedError,
      ),
    ).toBe(true);
  });

  it("throws the service's own message when it reports an error code in a 2xx reply", async () => {
    serve({ logId: "x", errorCode: 500, errorMsg: "model not loaded" });
    await expect(extractor().extract(new Uint8Array(1), "image/png", ["ar"])).rejects.toThrow(
      /model not loaded/,
    );
  });

  it("is refused with RequestTimedOutError when the service hangs past media.ocr.timeoutMs", async () => {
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
    // `extractor()` is configured with timeoutMs: 5000
    const pending = extractor()
      .extract(new Uint8Array(1), "image/png", ["ar"])
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(5000);
    expect(isRefusal(await pending, RequestTimedOutError)).toBe(true);
  });
});
