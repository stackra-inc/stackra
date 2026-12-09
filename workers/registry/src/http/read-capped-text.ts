/**
 * Stackra file contract:
 * Purpose: `readCappedText`: a request body as text, read as a stream and stopped as soon as it passes a byte limit
 *          (STA-3976 F5). The publish route used to trust `Content-Length`, which a client may leave out or send
 *          with a chunked body, and then buffered the whole body with `request.json()`.
 * Boundary: reads the body once; never logs it. Answers null when the body is larger than `limit`, so the caller
 *           answers 413 without reading the rest.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 7 and 19, as amended 2026-12-09).
 */

/**
 * The body of `request` as UTF-8 text, or null when it is larger than `limit` bytes.
 *
 * @param request - the incoming request; its body is consumed.
 * @param limit - the largest body, in bytes, that is read.
 * @example
 * const text = await readCappedText(request, 70_000_000);
 * if (text === null) return failure(413, "body is too large");
 */
export async function readCappedText(request: Request, limit: number): Promise<string | null> {
  // A declared length over the limit is refused before a byte is read; an absent or false one is checked below.
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > limit) return null;
  if (request.body === null) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      // Stop the upload here: the rest of the body is never buffered.
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}
