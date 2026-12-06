/**
 * Stackra file contract:
 * Purpose: `memoryR2Bucket()`, an in-memory stand-in for an R2 bucket binding with the rules the `r2` disk relies on:
 *          `put` takes bytes or a string (a stream of unknown length is refused, as R2 refuses it), `list` pages two keys
 *          at a time with a cursor, and a multipart upload completes only with equal parts but the last; it counts the
 *          multipart uploads started and aborted so a test can see which path a write took.
 * Boundary: test only; no workerd, no network. The objects live in the returned map.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 4).
 */
import type { R2BucketLike } from "#worker/types/r2-bucket-like.type";

/** One stored object. */
interface StoredObject {
  readonly bytes: Uint8Array;
  readonly uploaded: Date;
  readonly contentType?: string;
}

/** The stand-in bucket, its objects and what happened to multipart uploads. */
export interface MemoryR2Bucket {
  readonly bucket: R2BucketLike;
  readonly objects: Map<string, StoredObject>;
  readonly multipart: { started: number; aborted: number; failPart?: number };
}

/** The bytes of a `put` value; a stream is refused, as R2 refuses one of unknown length. */
function bytesOf(value: ReadableStream<Uint8Array> | Uint8Array | string): Uint8Array {
  if (typeof value === "string") return new TextEncoder().encode(value);
  if (value instanceof Uint8Array) return value.slice();
  throw new TypeError("Provided readable stream must have a known length");
}

/** The metadata view of a stored object. */
function metaOf(key: string, stored: StoredObject) {
  return {
    key,
    size: stored.bytes.byteLength,
    uploaded: stored.uploaded,
    ...(stored.contentType === undefined
      ? {}
      : { httpMetadata: { contentType: stored.contentType } }),
  };
}

/**
 * A fresh, empty stand-in bucket.
 *
 * @example
 * const { bucket, objects } = memoryR2Bucket();
 */
export function memoryR2Bucket(): MemoryR2Bucket {
  const objects = new Map<string, StoredObject>();
  const multipart: MemoryR2Bucket["multipart"] = { started: 0, aborted: 0 };
  const bucket: R2BucketLike = {
    get: async (key) => {
      const stored = objects.get(key);
      if (stored === undefined) return null;
      const bytes = stored.bytes.slice();
      return {
        ...metaOf(key, stored),
        body: new ReadableStream<Uint8Array>({
          start(controller) {
            // two chunks, so a reader that assumes one chunk is caught
            const half = Math.floor(bytes.byteLength / 2);
            if (half > 0) controller.enqueue(bytes.subarray(0, half));
            if (bytes.byteLength - half > 0) controller.enqueue(bytes.subarray(half));
            controller.close();
          },
        }),
      };
    },
    head: async (key) => {
      const stored = objects.get(key);
      return stored === undefined ? null : metaOf(key, stored);
    },
    put: async (key, value, options) => {
      const contentType = options?.httpMetadata?.contentType;
      const stored = {
        bytes: bytesOf(value),
        uploaded: new Date(),
        ...(contentType === undefined ? {} : { contentType }),
      };
      objects.set(key, stored);
      return metaOf(key, stored);
    },
    delete: async (keys) => {
      for (const key of typeof keys === "string" ? [keys] : keys) objects.delete(key);
    },
    list: async (options) => {
      const keys = [...objects.keys()].filter((key) => key.startsWith(options?.prefix ?? ""));
      keys.sort();
      const start = options?.cursor === undefined ? 0 : Number(options.cursor);
      const page = keys.slice(start, start + 2);
      const truncated = start + 2 < keys.length;
      return {
        objects: page.map((key) => metaOf(key, objects.get(key) as StoredObject)),
        truncated,
        ...(truncated ? { cursor: String(start + 2) } : {}),
      };
    },
    createMultipartUpload: async (key, options) => {
      multipart.started += 1;
      const parts = new Map<number, Uint8Array>();
      let open = true;
      return {
        uploadPart: async (partNumber, value) => {
          if (!open) throw new Error("The upload was aborted");
          if (multipart.failPart === partNumber) throw new Error(`part ${partNumber} failed`);
          parts.set(partNumber, value.slice());
          return { partNumber, etag: `etag-${partNumber}` };
        },
        complete: async (uploaded) => {
          const ordered = uploaded.map(
            ({ partNumber }) => parts.get(partNumber) ?? new Uint8Array(),
          );
          const sizes = ordered.slice(0, -1).map((part) => part.byteLength);
          if (new Set(sizes).size > 1)
            throw new Error("All non-trailing parts must have the same length");
          const total = ordered.reduce((sum, part) => sum + part.byteLength, 0);
          const bytes = new Uint8Array(total);
          let offset = 0;
          for (const part of ordered) {
            bytes.set(part, offset);
            offset += part.byteLength;
          }
          const contentType = options?.httpMetadata?.contentType;
          const stored = {
            bytes,
            uploaded: new Date(),
            ...(contentType === undefined ? {} : { contentType }),
          };
          objects.set(key, stored);
          return metaOf(key, stored);
        },
        abort: async () => {
          open = false;
          multipart.aborted += 1;
        },
      };
    },
  };
  return { bucket, objects, multipart };
}
