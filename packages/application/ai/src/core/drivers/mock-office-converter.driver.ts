/**
 * Stackra file contract:
 * Purpose: `MockOfficeConverterDriver`, the test `OfficeConverter`: it answers every office file with the same fixed
 *          text, so the attachments pipeline runs end to end with no parser.
 * Boundary: it reads no bytes and keeps none. Built with no arguments (the text "") so the container can make it;
 *           `of(text)` answers with the given text.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the plan's step 3.6: office conversion behind a port); ADR 0450 (decision 1); STA-3331.
 */
import { Driver } from "@stackra/container";

import { OfficeConverter } from "#contracts/ports/office-converter.port";

/** An office converter that answers with fixed text. */
export class MockOfficeConverterDriver extends Driver(OfficeConverter) {
  /** The text every file converts to. */
  private text = "";

  /**
   * A converter that answers with `text`.
   *
   * @param text - the text every file converts to.
   * @returns the driver.
   */
  static of(text: string): MockOfficeConverterDriver {
    const driver = new MockOfficeConverterDriver();
    driver.text = text;
    return driver;
  }

  /** The fixed text, whatever the file. */
  async toText(): Promise<string> {
    return this.text;
  }
}
