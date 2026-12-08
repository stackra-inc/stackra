/**
 * Stackra file contract:
 * Purpose: `withTransientRetry(work, options)`, runs one deploy command and, when it fails with a transient platform
 *          failure (`transientReasonOf`), waits and runs it again, once per entry of `delaysMs` (a short backoff with a
 *          limit). Each retry is logged with its reason; a failure that is not transient, or the last one, is thrown
 *          as it came, so the person reads the platform's own message (STA-3696).
 * Boundary: retries only what `transientReasonOf` names; every other failure surfaces at once. The caller decides
 *           which commands are safe to run twice (the Workers provider retries its wrangler commands only: an upload
 *           or a D1 migration step repeats safely, a migration a deploy already applied fails the retry with
 *           wrangler's own message). The log line names the command label and the reason, never the message itself.
 * Runtime: node
 * Governing contract: STA-3696; STA-2860 (one line per deploy phase).
 */
import { transientReasonOf } from "#core/functions/transient-reason-of.function";

/**
 * The result of `work`, retried on a transient platform failure.
 *
 * @param work - the command; called again from the start on each retry.
 * @param options.label - what the retry line calls the command (`wrangler versions upload`).
 * @param options.delaysMs - the wait before each retry; its length is the retry limit (`[5000, 15000]`: two retries).
 * @param options.sleep - waits; a test passes one that resolves at once.
 * @param options.log - receives each retry line.
 * @throws whatever `work` threw last, unchanged.
 * @example
 * await withTransientRetry(() => run("pnpm", args), { label: "wrangler versions upload", delaysMs: [5000, 15000], sleep, log });
 * // runway: retry 1 of 2 of wrangler versions upload in 5s: listing containers failed
 */
export async function withTransientRetry<T>(
  work: () => Promise<T>,
  options: {
    readonly label: string;
    readonly delaysMs: readonly number[];
    readonly sleep: (ms: number) => Promise<void>;
    readonly log: (line: string) => void;
  },
): Promise<T> {
  const limit = options.delaysMs.length;
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await work();
    } catch (error) {
      const reason = transientReasonOf(error instanceof Error ? error.message : String(error));
      const delay = options.delaysMs[attempt];
      if (reason === undefined || delay === undefined) throw error;
      options.log(
        `runway: retry ${attempt + 1} of ${limit} of ${options.label} in ${Math.round(delay / 1000)}s: ${reason}`,
      );
      await options.sleep(delay);
    }
  }
}
