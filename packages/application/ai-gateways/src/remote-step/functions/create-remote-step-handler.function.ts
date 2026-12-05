/**
 * Stackra file contract:
 * Purpose: `createRemoteStepHandler(options)`, the worker side of the remote step: a `fetch`-style handler that checks
 *          the key id before it reads anything, refuses a body over the cap while it streams in (a chunked body
 *          with no length is abandoned past it), accepts a POSTed step only when its
 *          signature (the request label over the key id, method, path, time, nonce and body) verifies within the
 *          skew and its nonce was never seen, runs it, and answers signed under the answer label over the same key,
 *          method, path and nonce. Anything else is a bare status (401, 405, 413, 400, 500), never a reason.
 * Boundary: `Request` and `Response` only, so it runs in a Worker, Node or Deno; the step and the answer are never
 *           logged, and a failure of the runner is a bare 500 (its message may carry content).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */
import { REMOTE_STEP_WIRE } from "#remote-step/constants/remote-step-wire.constant";
import { isStepSigned } from "#remote-step/functions/is-step-signed.function";
import { stepSignature } from "#remote-step/functions/step-signature.function";
import type { RemoteStep } from "#remote-step/types/remote-step.type";
import type { RemoteStepHandlerOptions } from "#remote-step/types/remote-step-handler-options.type";

/** The body as text, read while counting its bytes and abandoned past `cap` (a chunked body has no length). */
async function cappedText(request: Request, cap: number): Promise<string | undefined> {
  if (request.body === null) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    // oxlint-disable-next-line no-await-in-loop -- reason: the body is read chunk by chunk, counting as it goes
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > cap) {
      await reader.cancel().catch(() => undefined);
      return undefined;
    }
    chunks.push(value);
  }
  const whole = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    whole.set(chunk, at);
    at += chunk.byteLength;
  }
  return new TextDecoder().decode(whole);
}

/** A bare response of `status`. */
const bare = (status: number): Response => new Response(null, { status });

/**
 * A remote step handler.
 *
 * @example
 * export default { fetch: createRemoteStepHandler({ keys: { k1: key }, claim: nonces.claim, run: (step) => run(step) }) };
 */
export function createRemoteStepHandler(
  options: RemoteStepHandlerOptions,
): (request: Request) => Promise<Response> {
  const now = options.now ?? Date.now;
  return async (request) => {
    if (request.method !== "POST") return bare(405);
    const kid = request.headers.get(REMOTE_STEP_WIRE.kidHeader) ?? "";
    const key = Object.hasOwn(options.keys, kid) ? options.keys[kid] : undefined;
    if (key === undefined) return bare(401);
    if (Number(request.headers.get("content-length") ?? "0") > REMOTE_STEP_WIRE.maxBodyBytes)
      return bare(413);
    const body = await cappedText(request, REMOTE_STEP_WIRE.maxBodyBytes);
    if (body === undefined) return bare(413);
    const path = new URL(request.url).pathname;
    const nonce = request.headers.get(REMOTE_STEP_WIRE.nonceHeader) ?? "";
    const isGenuine =
      /^[\da-f]{32}$/.test(nonce) &&
      (await isStepSigned(
        key,
        {
          label: REMOTE_STEP_WIRE.requestLabel,
          kid,
          method: "POST",
          path,
          time: request.headers.get(REMOTE_STEP_WIRE.timeHeader) ?? "",
          nonce,
          body,
        },
        request.headers.get(REMOTE_STEP_WIRE.signatureHeader),
        now(),
      ));
    if (!isGenuine) return bare(401);
    // Claimed only once genuine, so a forged request never burns a real nonce.
    if (!(await options.claim(`step-request:${nonce}`, 2 * REMOTE_STEP_WIRE.skewSeconds)))
      return bare(401);
    let step: RemoteStep;
    try {
      step = JSON.parse(body) as RemoteStep;
    } catch {
      return bare(400);
    }
    if (step.v !== 1 || !Array.isArray(step.messages)) return bare(400);
    let answer: string;
    try {
      answer = JSON.stringify(await options.run(step));
    } catch {
      return bare(500);
    }
    const time = String(Math.floor(now() / 1000));
    return new Response(answer, {
      status: 200,
      headers: {
        "content-type": "application/json",
        [REMOTE_STEP_WIRE.kidHeader]: kid,
        [REMOTE_STEP_WIRE.timeHeader]: time,
        [REMOTE_STEP_WIRE.nonceHeader]: nonce,
        [REMOTE_STEP_WIRE.signatureHeader]: await stepSignature(key, {
          label: REMOTE_STEP_WIRE.answerLabel,
          kid,
          method: "POST",
          path,
          time,
          nonce,
          body: answer,
        }),
      },
    });
  };
}
