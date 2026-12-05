/**
 * Stackra file contract:
 * Purpose: `MemoryFileStoreDriver`, the in-process `FileStore`: files held in a map by an unguessable key with their
 *          scope, person and served headers, links of the form `memory:<key>`, for tests, evals and local runs.
 * Boundary: no storage and no network; nothing survives the process. A key is `att/<random UUID>`; a key answers only
 *           for the person and scope it was put for, and a malformed key (`isStoreKey`) answers nothing. Built with no
 *           arguments so the container can make it. `size` and `served` are for tests.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28: the `FileStore` port); ADR 0450 (decision 1: memory drivers); STA-3331.
 */
import { Driver } from "@stackra/container";

import { isStoreKey } from "#contracts/functions/is-store-key.function";
import { FileStore } from "#contracts/ports/file-store.port";

/** One held file. */
interface Held {
  readonly scope: string;
  readonly owner: string;
  readonly name: string;
  readonly mediaType: string;
  readonly served: {
    readonly contentType: string;
    readonly disposition: "inline" | "attachment";
    readonly noSniff: true;
  };
  readonly bytes: Uint8Array;
}

/** Attachments held in memory. */
export class MemoryFileStoreDriver extends Driver(FileStore) {
  /** The files by key. */
  private readonly files = new Map<string, Held>();

  /** How many files are held. */
  get size(): number {
    return this.files.size;
  }

  /** The headers a held file is served with, for tests. */
  served(key: string): Held["served"] | undefined {
    return this.files.get(key)?.served;
  }

  /** Holds the file under a fresh unguessable key. */
  async put(file: {
    readonly scope: string;
    readonly owner: string;
    readonly name: string;
    readonly mediaType: string;
    readonly served: Held["served"];
    readonly bytes: Uint8Array;
  }): Promise<{ readonly key: string }> {
    const key = `att/${crypto.randomUUID()}`;
    this.files.set(key, {
      scope: file.scope,
      owner: file.owner,
      name: file.name,
      mediaType: file.mediaType,
      served: file.served,
      bytes: file.bytes,
    });
    return { key };
  }

  /** `memory:<key>` for the owner's key in the scope, else `undefined`. */
  async url(
    key: string,
    options: { readonly scope: string; readonly owner: string; readonly ttlSeconds: number },
  ): Promise<string | undefined> {
    return this.ownedBy(key, options) ? `memory:${key}` : undefined;
  }

  /** The held file's name, media type and size, for the owner's key in the scope, else `undefined`. */
  async describe(
    key: string,
    options: { readonly scope: string; readonly owner: string },
  ): Promise<
    { readonly name: string; readonly mediaType: string; readonly bytes: number } | undefined
  > {
    const held = this.ownedBy(key, options) ? this.files.get(key) : undefined;
    return held === undefined
      ? undefined
      : { name: held.name, mediaType: held.mediaType, bytes: held.bytes.length };
  }

  /** Forgets the file, when the key is the owner's in the scope. */
  async remove(
    key: string,
    options: { readonly scope: string; readonly owner: string },
  ): Promise<void> {
    if (this.ownedBy(key, options)) this.files.delete(key);
  }

  /** True when the key is well formed and held for this person in this scope. */
  private ownedBy(
    key: string,
    options: { readonly scope: string; readonly owner: string },
  ): boolean {
    const held = isStoreKey(key) ? this.files.get(key) : undefined;
    return held !== undefined && held.scope === options.scope && held.owner === options.owner;
  }
}
