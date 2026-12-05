/**
 * Stackra file contract:
 * Purpose: `AttachmentFile`, a file the person picked, as the client's attachment pipeline reads it: its name, media
 *          type, size and bytes.
 * Boundary: a structural type only, so `./client` names no DOM type: a web `File` fits through a small wrapper
 *           (`bytes: async () => new Uint8Array(await file.arrayBuffer())`), and so does a phone picker's result.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (the plan's step 3.6); STA-3331.
 */

/** A picked file. */
export interface AttachmentFile {
  /** The file's name. */
  readonly name: string;
  /** The declared media type. */
  readonly type: string;
  /** The size in bytes. */
  readonly size: number;
  /** Reads the bytes. */
  readonly bytes: () => Promise<Uint8Array>;
}
