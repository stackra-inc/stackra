/**
 * Stackra file contract:
 * Purpose: `MockOfficeConverterDriver`, the test `OfficeConverter`: it answers every office file with the same fixed
 *          text, optionally after a delay, or fails, so the pipeline's limits and failures run with no parser.
 * Boundary: it reads no bytes and keeps none. Built with no arguments (the text "") so the container can make it;
 *           `of(text, delayMs)` answers with the text after the delay (honouring the abort signal), `failing()` always
 *           throws.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the plan's step 3.6: office conversion behind a port); ADR 0450 (decision 1); STA-3331.
 */
import { Driver } from "@stackra/container";

import { OfficeConverter } from "#contracts/ports/office-converter.port";

/** An office converter that answers with fixed text. */
export class MockOfficeConverterDriver extends Driver(OfficeConverter) {
  /** The text every file converts to. */
  private text = "";

  /** Milliseconds to wait before answering. */
  private delayMs = 0;

  /** True to fail every conversion. */
  private fails = false;

  /**
   * A converter that answers with `text`, after `delayMs`.
   *
   * @param text - the text every file converts to.
   * @param delayMs - milliseconds to wait first.
   * @returns the driver.
   */
  static of(text: string, delayMs = 0): MockOfficeConverterDriver {
    const driver = new MockOfficeConverterDriver();
    driver.text = text;
    driver.delayMs = delayMs;
    return driver;
  }

  /**
   * A converter that always fails.
   *
   * @returns the driver.
   */
  static failing(): MockOfficeConverterDriver {
    const driver = new MockOfficeConverterDriver();
    driver.fails = true;
    return driver;
  }

  /** The fixed text, after the delay, unless it fails or the signal aborts first. */
  async toText(file: { readonly signal: AbortSignal }): Promise<string> {
    if (this.fails) throw new Error("conversion_failed");
    if (this.delayMs > 0)
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, this.delayMs);
        file.signal.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new Error("aborted"));
        });
      });
    return this.text;
  }
}
