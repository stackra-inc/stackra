/**
 * Stackra file contract:
 * Purpose: `BootError`, the one documented programmer error of ADR 0232: a mistake in how the code is put together,
 *          found while it boots or declares itself (a port with no driver bound, a decorator given a bad option, a
 *          class that breaks its kind's shape, a config that fails its schema at startup). It is the only raw-`Error`
 *          subclass `stackra/no-raw-throw` expects runtime source to throw besides a `Refusal`.
 * Boundary: a plain `Error`, not a refusal: no caller ever caused it, so it has no kind, no envelope and no code in
 *           the catalogue; it stops the boot with a readable message, and the cause is kept. Never throw it on a
 *           request path: a failure a caller can meet is a `Refusal` with one of the ten kinds (ADR 0140). Built with
 *           `create`, not `new` (ADR 0328). The message names what is wrong and how to fix it, and holds no secret or
 *           personal value.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (decision 3; enforcement amendment of 2026-12-09); ADR 0328 (`create`, not `new`);
 *                     ADR 0140; STA-3950.
 */

/**
 * A programmer error found at boot or declaration time.
 *
 * @example
 * if (driver === undefined)
 *   throw BootError.create("queue: no driver is bound for QueuePort; bind one in the module's drivers");
 */
export class BootError extends Error {
  /**
   * Use `BootError.create`; the constructor is the `Error` one, kept for `instanceof` and subclassing.
   *
   * @param message - what is wrong and how to fix it.
   * @param options - the standard `Error` options (`cause`).
   */
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "BootError";
  }

  /**
   * Builds a boot error.
   *
   * @param message - what is wrong and how to fix it; no secret or personal value.
   * @param options - `cause`: the error that revealed the mistake, kept on the chain.
   * @returns the error, ready to throw.
   */
  static create(message: string, options: { readonly cause?: unknown } = {}): BootError {
    return new BootError(
      message,
      options.cause === undefined ? undefined : { cause: options.cause },
    );
  }
}
