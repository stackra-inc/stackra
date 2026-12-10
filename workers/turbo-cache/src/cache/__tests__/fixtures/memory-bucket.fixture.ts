/**
 * Stackra file contract:
 * Purpose: test fixture: `memoryBucket()`, an in-memory stand-in for the R2 binding (head, get, and a put that honours
 *          R2's `onlyIf` etag conditions and answers `null` when one fails) with `seed` for writing an object at a
 *          chosen upload time, `keys()` listing what is stored and `text()` reading one back.
 * Boundary: test only; no R2, no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement).
 */
import type { TurboCacheBucket, TurboCacheObjectBody } from "#src/interfaces";

/** One stored object. */
type Stored = {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly uploaded: Date;
  readonly etag: string;
  readonly customMetadata: Record<string, string>;
};

/** The stand-in bucket plus its test helpers. */
export type MemoryBucket = TurboCacheBucket & {
  seed(key: string, text: string, options?: Partial<Omit<Stored, "bytes" | "etag">>): void;
  keys(): string[];
  text(key: string): string | undefined;
};

/** A fresh, empty stand-in bucket. */
export function memoryBucket(): MemoryBucket {
  const objects = new Map<string, Stored>();
  let version = 0;
  const nextEtag = (): string => `etag-${(version += 1)}`;
  const meta = (stored: Stored) => ({
    size: stored.bytes.byteLength,
    uploaded: stored.uploaded,
    etag: stored.etag,
    customMetadata: stored.customMetadata,
  });
  return {
    head: async (key) => {
      const stored = objects.get(key);
      return stored === undefined ? null : meta(stored);
    },
    get: async (key): Promise<TurboCacheObjectBody | null> => {
      const stored = objects.get(key);
      return stored === undefined
        ? null
        : { ...meta(stored), body: new Blob([stored.bytes]).stream() };
    },
    put: async (key, value, options) => {
      const current = objects.get(key);
      const { etagDoesNotMatch, etagMatches } = options.onlyIf;
      // R2: `etagDoesNotMatch: "*"` fails when the key exists; `etagMatches` fails unless it holds that etag.
      if (etagDoesNotMatch === "*" && current !== undefined) return null;
      if (etagDoesNotMatch !== undefined && etagDoesNotMatch === current?.etag) return null;
      if (etagMatches !== undefined && etagMatches !== current?.etag) return null;
      const bytes = new Uint8Array(await new Response(value).arrayBuffer());
      const stored = {
        bytes,
        uploaded: new Date(),
        etag: nextEtag(),
        customMetadata: { ...options.customMetadata },
      };
      objects.set(key, stored);
      return meta(stored);
    },
    seed: (key, text, options = {}) => {
      objects.set(key, {
        bytes: new TextEncoder().encode(text),
        uploaded: options.uploaded ?? new Date(),
        etag: nextEtag(),
        customMetadata: options.customMetadata ?? {},
      });
    },
    keys: () => [...objects.keys()],
    text: (key) => {
      const stored = objects.get(key);
      return stored === undefined ? undefined : new TextDecoder().decode(stored.bytes);
    },
  };
}
