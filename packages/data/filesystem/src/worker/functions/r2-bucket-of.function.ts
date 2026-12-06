/**
 * Stackra file contract:
 * Purpose: `r2BucketOf(name)`, the R2 bucket binding the configuration names, checked: what the `r2` disk reads and
 *          writes through.
 * Boundary: reads through `workerBinding` (the Worker's `env`), so tests mock that file. A missing binding, or one that
 *           lacks a method the disk calls, is a `TypeError` naming the binding and the config key, raised when the
 *           container builds the disk (the boot), never on a request.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5: configuration names the binding).
 */
import { workerBinding } from "#worker/functions/worker-binding.function";
import type { R2BucketLike } from "#worker/types/r2-bucket-like.type";

/** The binding methods the `r2` disk calls. */
const METHODS = ["get", "head", "put", "delete", "list", "createMultipartUpload"] as const;

/**
 * The R2 bucket bound as `name`.
 *
 * @throws TypeError when the Worker has no such binding or it is not an R2 bucket.
 * @example
 * const bucket = r2BucketOf(config.r2.binding);
 */
export function r2BucketOf(name: string): R2BucketLike {
  const bound = workerBinding(name) as Partial<Record<string, unknown>> | undefined | null;
  if (bound === undefined || bound === null)
    throw new TypeError(
      `The r2 disk needs the R2 bucket binding "${name}" (filesystem.r2.binding): the Worker has no such binding`,
    );
  const missing = METHODS.filter((method) => typeof bound[method] !== "function");
  if (missing.length > 0)
    throw new TypeError(
      `The binding "${name}" (filesystem.r2.binding) is not an R2 bucket: it has no ${missing.join(", ")}`,
    );
  return bound as unknown as R2BucketLike;
}
