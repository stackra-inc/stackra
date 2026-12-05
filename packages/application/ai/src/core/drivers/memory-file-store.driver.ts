/**
 * Stackra file contract:
 * Purpose: `MemoryFileStoreDriver`, the in-process `FileStore`: files held in a map by key with their scope, links of
 *          the form `memory:<key>`, for tests, evals and local runs.
 * Boundary: no storage and no network; nothing survives the process. A key answers only in the scope it was put
 *           under. Built with no arguments so the container can make it. `size` is for tests.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28: the `FileStore` port); ADR 0450 (decision 1: memory drivers); STA-3331.
 */
import { Driver } from "@stackra/container";

import { FileStore } from "#contracts/ports/file-store.port";

/** Attachments held in memory. */
export class MemoryFileStoreDriver extends Driver(FileStore) {
  /** The files by key, each with its scope. */
  private readonly files = new Map<
    string,
    { readonly scope: string; readonly bytes: Uint8Array }
  >();

  /** How many files are held. */
  get size(): number {
    return this.files.size;
  }

  /** Holds the file under a fresh key. */
  async put(file: {
    readonly scope: string;
    readonly name: string;
    readonly mediaType: string;
    readonly bytes: Uint8Array;
  }): Promise<{ readonly key: string }> {
    const key = `att/${crypto.randomUUID()}`;
    this.files.set(key, { scope: file.scope, bytes: file.bytes });
    return { key };
  }

  /** `memory:<key>` for a key in `scope`, else `undefined`. */
  async url(
    key: string,
    options: { readonly scope: string; readonly ttlSeconds: number },
  ): Promise<string | undefined> {
    return this.files.get(key)?.scope === options.scope ? `memory:${key}` : undefined;
  }

  /** Forgets the file, when the key is in `scope`. */
  async remove(key: string, options: { readonly scope: string }): Promise<void> {
    if (this.files.get(key)?.scope === options.scope) this.files.delete(key);
  }
}
