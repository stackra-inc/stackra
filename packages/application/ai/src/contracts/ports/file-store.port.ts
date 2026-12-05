/**
 * Stackra file contract:
 * Purpose: `FileStore`, the port through which the assistant keeps attachments in the product's own storage: put a
 *          file under a scope and get its key, mint a short-lived link to a key in the same scope, and remove it. A
 *          `store:<key>` link in the stream names a file kept here.
 * Boundary: the product binds its storage driver (R2, S3, the database); the kit ships only the memory driver for
 *           tests. A key never opens across scopes: `url` answers nothing for a key in another scope, so a forged
 *           `store:` link reaches nothing. The kit logs no bytes; retention is the product's storage rule.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28: `FileStore` is one of the four ports the server adds; amendment of
 *                     2026-12-05: `store:<key>` file links); ADR 0376 (ports and drivers); STA-3331.
 */
import { Port } from "@stackra/contracts";

/** The product's storage for attachments. */
export abstract class FileStore extends Port {
  /** Type-only port key, so `DriverName<FileStore>` narrows to this port's drivers. */
  declare readonly "~key": "ai.FileStore";

  /** Keeps a file under `scope`; returns its key (letters, digits, `.`, `_`, `/`, `-`). */
  abstract put(file: {
    readonly scope: string;
    readonly name: string;
    readonly mediaType: string;
    readonly bytes: Uint8Array;
  }): Promise<{ readonly key: string }>;

  /** A link to the file that lives `ttlSeconds`, or `undefined` when the key is not in `scope`. */
  abstract url(
    key: string,
    options: { readonly scope: string; readonly ttlSeconds: number },
  ): Promise<string | undefined>;

  /** Removes the file, when the key is in `scope`. */
  abstract remove(key: string, options: { readonly scope: string }): Promise<void>;
}
