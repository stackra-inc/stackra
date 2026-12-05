/**
 * Stackra file contract:
 * Purpose: `OfficeConverter`, the port that turns an office file (Word, Excel or PowerPoint in the Open XML formats)
 *          into plain text the model can read.
 * Boundary: the product binds a converter; the kit ships only a mock for tests and runs no parser of its own. Only an
 *          out-of-process converter may be bound: the driver hands the bytes to a separate Worker, child process or
 *          service it can kill hard, never parses them in the server process (a synchronous parse there would block
 *          the caller's time limit, which is a race on the event loop). That converter must:
 *          - stop past `limits.maxExpandedBytes` of inflated data or `limits.maxEntries` zip entries (zip bombs);
 *          - resolve no external entity or link in the document XML (XXE);
 *          - stop when `signal` aborts (the caller's time limit);
 *          - return at most `limits.maxTextLength` characters;
 *          - keep no copy of the bytes.
 *          `acceptAttachment` also enforces the time limit and the text cap itself, and converts before anything is
 *          stored.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the plan's step 3.6: office files converted to text); ADR 0376; STA-3331 (review M4).
 */
import { Port } from "@stackra/contracts";

/** Turns office files into text. */
export abstract class OfficeConverter extends Port {
  /** Type-only port key, so `DriverName<OfficeConverter>` narrows to this port's drivers. */
  declare readonly "~key": "ai.OfficeConverter";

  /** The file's text, in reading order, within the limits. */
  abstract toText(file: {
    readonly mediaType: string;
    readonly bytes: Uint8Array;
    readonly limits: {
      readonly maxExpandedBytes: number;
      readonly maxEntries: number;
      readonly maxTextLength: number;
    };
    readonly signal: AbortSignal;
  }): Promise<string>;
}
