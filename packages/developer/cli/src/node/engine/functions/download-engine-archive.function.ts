/**
 * Stackra file contract:
 * Purpose: `downloadEngineArchive(url, partial, fetchImpl, limits?)`, fetches one engine archive into `partial`,
 *          resuming after a failed download: when `partial` already holds bytes it asks for the rest (`Range`), appends
 *          on a 206 answer whose `Content-Range` starts where the file ends, starts over on a 200 or on a 206 that
 *          starts anywhere else, and keeps what it has on a 416 (the file is already whole; the checksum decides). A
 *          download cut off half way leaves its bytes for the next run. A download that stalls (no byte for
 *          `idleMs`) is stopped, and one that grows past `maxBytes` is stopped and deleted.
 * Boundary: writes `partial` only, opened with `O_NOFOLLOW` and mode 0600, so a link planted at that path is refused
 *           rather than followed; never verifies, unpacks or runs it (the caller does, in that order). Refuses an
 *           answer that was redirected to a plain-http address off this machine. Called only while the caller holds the
 *           version's cache lock, so no other run writes the same file.
 * Runtime: node
 * Governing contract: STA-3270 (resumable, offline message; review findings M2, M3, L1, L2, L4).
 */
import { constants, existsSync, rmSync, statSync } from "node:fs";
import { open } from "node:fs/promises";

import { EngineUnavailableError } from "#node/engine/errors/engine-unavailable.error";
import { secureOrigin } from "#node/engine/functions/secure-origin.function";
import type { EngineOptions } from "#node/engine/types/engine-options.type";

/** No byte for this long ends the download (a stalled connection must not hold the cache lock for ever). */
const IDLE_MS = 60_000;

/** No engine archive is near this size (about 60 MB today); a larger stream is a wrong file or a bad mirror. */
const MAX_BYTES = 512 * 1024 ** 2;

/**
 * Downloads (or finishes downloading) the archive.
 *
 * @param url - the archive's address.
 * @param partial - the file the bytes go to; kept across runs.
 * @param fetchImpl - `fetch`.
 * @param limits - `idleMs` (default 60 s) and `maxBytes` (default 512 MiB); tests make them small.
 * @throws EngineUnavailableError when the host cannot be reached, answers with an error, stalls, or sends too much;
 *         the message names the address and the next step.
 * @example
 * await downloadEngineArchive(url, join(dir, "archive.tar.gz.partial"), fetch);
 */
export async function downloadEngineArchive(
  url: string,
  partial: string,
  fetchImpl: NonNullable<EngineOptions["fetch"]>,
  limits: { readonly idleMs?: number; readonly maxBytes?: number } = {},
): Promise<void> {
  const { idleMs = IDLE_MS, maxBytes = MAX_BYTES } = limits;
  const have = existsSync(partial) ? statSync(partial).size : 0;
  // One controller for the whole exchange; the idle timer is restarted by every byte that arrives.
  const controller = new AbortController();
  let idle = setTimeout(() => controller.abort(), idleMs);
  const stalled = (): EngineUnavailableError =>
    new EngineUnavailableError(
      `the engine download from ${url} stalled (no data for ${Math.round(idleMs / 1000)} s): ` +
        "run the command again to resume it",
    );
  try {
    let response: Response;
    try {
      response = await fetchImpl(url, {
        headers: have > 0 ? { range: `bytes=${have}-` } : {},
        signal: controller.signal,
      });
    } catch (error) {
      if (controller.signal.aborted) throw stalled();
      // fetch rejects only when no answer arrived at all: no network, no DNS, a refused connection.
      const cause =
        (error as { cause?: { code?: string } }).cause?.code ?? (error as Error).message;
      throw new EngineUnavailableError(
        `the engine is not in the cache and ${url} cannot be reached (${cause}). ` +
          "Connect to the network and run `stackra engine fetch`, or set STACKRA_ENGINE_HOST to an https mirror " +
          "that serves the same archive",
      );
    }
    // A redirect may not leave https (the checksum would still hold, but the request would travel in the clear).
    if (response.url !== "" && !secureOrigin(response.url))
      throw new EngineUnavailableError(
        `${url} redirected to ${response.url}, which is not https: Stackra downloads the engine over https only`,
      );
    // Already whole: the server has nothing past the end of what we hold.
    if (response.status === 416 && have > 0) return;
    if (response.status !== 200 && response.status !== 206) {
      throw new EngineUnavailableError(
        `${url} answered ${response.status} ${response.statusText}: the engine archive is not there. ` +
          "Check STACKRA_ENGINE_HOST if you set it; otherwise report it, since the pinned release should not move",
      );
    }
    if (response.body === null)
      throw new EngineUnavailableError(`${url} answered with no body: run the command again`);
    // A 206 continues our bytes only when it starts exactly where the file ends; anything else starts over.
    const start = /^bytes (\d+)-/.exec(response.headers.get("content-range") ?? "")?.[1];
    const append = response.status === 206 && have > 0 && Number(start) === have;
    if (response.status === 206 && !append) {
      await response.body.cancel();
      rmSync(partial, { force: true });
      clearTimeout(idle);
      return await downloadEngineArchive(url, partial, fetchImpl, limits);
    }
    // Each chunk is written before the next is read, so every byte that arrived is on disk when the connection
    // drops (a stream pipeline would discard its queued writes on the error).
    const flags =
      constants.O_WRONLY |
      constants.O_CREAT |
      constants.O_NOFOLLOW |
      (append ? constants.O_APPEND : constants.O_TRUNC);
    let file;
    try {
      file = await open(partial, flags, 0o600);
    } catch (error) {
      throw new EngineUnavailableError(
        `cannot write the engine download ${partial} (${(error as NodeJS.ErrnoException).code ?? (error as Error).message})`,
      );
    }
    let size = append ? have : 0;
    try {
      for await (const chunk of response.body) {
        clearTimeout(idle);
        idle = setTimeout(() => controller.abort(), idleMs);
        size += chunk.byteLength;
        if (size > maxBytes) {
          controller.abort(); // stop the transfer itself, not only our writing
          await file.close();
          rmSync(partial, { force: true });
          throw new EngineUnavailableError(
            `${url} sent more than ${maxBytes} bytes, far more than any engine archive: the download was stopped ` +
              "and deleted. Check STACKRA_ENGINE_HOST if you set it",
          );
        }
        await file.write(chunk);
      }
    } catch (error) {
      if (error instanceof EngineUnavailableError) throw error;
      if (controller.signal.aborted) throw stalled();
      // The bytes that did arrive stay in `partial`: the next run asks only for the rest.
      const got = existsSync(partial) ? statSync(partial).size : 0;
      throw new EngineUnavailableError(
        `the engine download from ${url} stopped after ${got} bytes (${(error as Error).message}): ` +
          "run the command again to resume it",
      );
    } finally {
      // Closing twice (after the size refusal) is harmless: the second close is a no-op error we ignore.
      await file.close().catch(() => {});
    }
  } finally {
    clearTimeout(idle);
  }
}
