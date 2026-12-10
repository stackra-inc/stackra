/**
 * Stackra file contract:
 * Purpose: `shutdownWithin(instance, hook, timeoutMs)`, one shutdown hook of `Container.close()` run in isolation
 *          (STA-3956): it resolves `undefined` when the hook finished in time, or an `Error` naming the instance's
 *          class when the hook threw, rejected or ran past `timeoutMs`. It never throws, so `close()` always goes on to
 *          the next hook.
 * Boundary: pure apart from one timer, cleared when the hook settles and never keeping a Node process alive. A hung
 *           hook is not cancelled (JavaScript cannot), only no longer waited for. The error names the class and the
 *           failure's kind (`threw TypeError`, `timed out after 10000 ms`), never the hook's own message, which may
 *           carry a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0263 (lifecycle); ADR 0184 (amendment of 9 Dec 2026, STA-3956).
 */

/**
 * Runs `hook` on `instance`, bounded by `timeoutMs`.
 *
 * @example
 * const failure = await shutdownWithin(pool, pool.onApplicationShutdown, 10_000);
 * if (failure !== undefined) failures.push(failure);
 */
export async function shutdownWithin(
  instance: object,
  hook: () => unknown,
  timeoutMs: number,
): Promise<Error | undefined> {
  const name = instance.constructor.name || "an instance";
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<Error>((resolve) => {
    timer = setTimeout(
      () => resolve(new Error(`${name} timed out after ${timeoutMs} ms`)),
      timeoutMs,
    );
    (timer as { unref?: () => void }).unref?.();
  });
  const run = (async (): Promise<Error | undefined> => {
    try {
      await hook.call(instance);
      return undefined;
    } catch (error) {
      return new Error(`${name} threw ${error instanceof Error ? error.name : typeof error}`, {
        cause: error,
      });
    }
  })();
  try {
    return await Promise.race([run, late]);
  } finally {
    clearTimeout(timer);
  }
}
