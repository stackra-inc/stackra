/**
 * Stackra file contract:
 * Purpose: `downloadEngineArchive(url, partial, fetchImpl)`, fetches one engine archive into `partial`, resuming
 *          after a failed download: when `partial` already holds bytes it asks for the rest (`Range`), appends on a
 *          206 answer, starts over on a 200, and keeps what it has on a 416 (the file is already whole; the checksum
 *          decides). A download cut off half way leaves its bytes for the next run.
 * Boundary: writes `partial` only; never verifies, unpacks or runs it (the caller does, in that order). Called only
 *           while the caller holds the version's cache lock, so no other run writes the same file.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 8 (resumable, offline message).
 */
import { existsSync, statSync } from "node:fs";
import { open } from "node:fs/promises";

import { EngineUnavailableError } from "#node/engine/errors/engine-unavailable.error";

/** What the download needs of `fetch`: injected so tests use a local server and production uses the global one. */
type FetchLike = (
  url: string,
  init: { readonly headers: Record<string, string> },
) => Promise<Response>;

/**
 * Downloads (or finishes downloading) the archive.
 *
 * @param url - the archive's address.
 * @param partial - the file the bytes go to; kept across runs.
 * @param fetchImpl - `fetch`.
 * @throws EngineUnavailableError when the host cannot be reached or answers with an error; the message names the
 *         address and the next step.
 * @example
 * await downloadEngineArchive(url, join(dir, "engine.tar.gz.partial"), fetch);
 */
export async function downloadEngineArchive(
  url: string,
  partial: string,
  fetchImpl: FetchLike,
): Promise<void> {
  const have = existsSync(partial) ? statSync(partial).size : 0;
  let response: Response;
  try {
    response = await fetchImpl(url, { headers: have > 0 ? { range: `bytes=${have}-` } : {} });
  } catch (error) {
    // fetch rejects only when no answer arrived at all: no network, no DNS, a refused connection.
    const cause = (error as { cause?: { code?: string } }).cause?.code ?? (error as Error).message;
    throw new EngineUnavailableError(
      `the engine is not in the cache and ${url} cannot be reached (${cause}). ` +
        "Connect to the network and run `stackra engine fetch`, or set STACKRA_ENGINE_HOST to a mirror that serves " +
        "the same archive",
    );
  }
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
  // A 206 continues our bytes; a 200 is the whole file again (the host ignored the range), so start over.
  const append = response.status === 206 && have > 0;
  // Each chunk is written before the next is read, so every byte that arrived is on disk when the connection drops
  // (a stream pipeline would discard its queued writes on the error).
  const file = await open(partial, append ? "a" : "w");
  try {
    for await (const chunk of response.body) await file.write(chunk);
  } catch (error) {
    // The bytes that did arrive stay in `partial`: the next run asks only for the rest.
    const got = existsSync(partial) ? statSync(partial).size : 0;
    throw new EngineUnavailableError(
      `the engine download from ${url} stopped after ${got} bytes (${(error as Error).message}): ` +
        "run the command again to resume it",
    );
  } finally {
    await file.close();
  }
}
