/**
 * Stackra file contract:
 * Purpose: `OfficeConverter`, the port that turns an office file (Word, Excel or PowerPoint in the Open XML formats)
 *          into plain text the model can read.
 * Boundary: the product binds a converter (a Worker, a library, a document service); the kit ships only a mock for
 *           tests and keeps no converter of its own, so no parser runs in the kit by default. A converter keeps no
 *           copy of the bytes.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the plan's step 3.6: office files converted to text); ADR 0376; STA-3331.
 */
import { Port } from "@stackra/contracts";

/** Turns office files into text. */
export abstract class OfficeConverter extends Port {
  /** Type-only port key, so `DriverName<OfficeConverter>` narrows to this port's drivers. */
  declare readonly "~key": "ai.OfficeConverter";

  /** The file's text, in reading order. */
  abstract toText(file: {
    readonly mediaType: string;
    readonly bytes: Uint8Array;
  }): Promise<string>;
}
