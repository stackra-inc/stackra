/**
 * Stackra file contract:
 * Purpose: `FileStore`, the port through which the assistant keeps attachments in the product's own storage: put a
 *          file for one person in one scope and get its key, mint a short-lived link for that person, and remove it. A
 *          `store:<key>` link in the stream names a file kept here.
 * Boundary: the product binds its storage driver (R2, S3, the database); the kit ships only the memory driver for
 *          tests. Every driver must:
 *          - make keys unguessable (at least 122 random bits, never derived from the name) and well formed
 *            (`isStoreKey`: no `..`, no leading slash, no separator but `/`), and refuse any other key;
 *          - bind each file to its person (`owner`) and scope, and answer `url`, `describe` and `remove` only for the
 *            same person in the same scope, so a model that names another person's key reaches nothing;
 *          - keep the name, the checked media type and the size it was put with, for `describe`;
 *          - serve the file with the `served` headers it was put with (`servedHeadersOf`: a safe content type,
 *            `Content-Disposition: attachment` for everything but the four image types, `nosniff`), never a type
 *            inferred from the name.
 *          The kit logs no bytes; retention is the product's storage rule.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28: `FileStore` is one of the four ports the server adds; amendment of
 *                     2026-12-05: `store:<key>` file links); ADR 0376 (ports and drivers); STA-3331 (review M5).
 */
import { Port } from "@stackra/contracts";

/** The product's storage for attachments. */
export abstract class FileStore extends Port {
  /** Type-only port key, so `DriverName<FileStore>` narrows to this port's drivers. */
  declare readonly "~key": "ai.FileStore";

  /** Keeps a file for `owner` under `scope`; returns its unguessable key. */
  abstract put(file: {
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
  }): Promise<{ readonly key: string }>;

  /** A link that lives `ttlSeconds`, or `undefined` unless the key is `owner`'s in `scope`. */
  abstract url(
    key: string,
    options: { readonly scope: string; readonly owner: string; readonly ttlSeconds: number },
  ): Promise<string | undefined>;

  /**
   * What the file was kept as (its name, its checked media type and its size in bytes), or `undefined` unless the key
   * is `owner`'s in `scope`. The server reads a `send`'s attachments from here, never from the client's reference.
   */
  abstract describe(
    key: string,
    options: { readonly scope: string; readonly owner: string },
  ): Promise<
    { readonly name: string; readonly mediaType: string; readonly bytes: number } | undefined
  >;

  /** Removes the file, when the key is `owner`'s in `scope`. */
  abstract remove(
    key: string,
    options: { readonly scope: string; readonly owner: string },
  ): Promise<void>;
}
