/**
 * Stackra file contract:
 * Purpose: `createRemoteStepHandler(options)`, the worker side of the remote step: a `fetch`-style handler that
 *          accepts a POSTed step only when its key id is known and its signature and time verify, runs it, and answers
 *          signed with the same key; anything else is a bare 401 (or 405, 400), never a reason.
 * Boundary: `Request` and `Response` only, so it runs in a Worker, Node or Deno; the step and the answer are never
 *           logged.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */
import { REMOTE_STEP_WIRE } from "#remote-step/constants/remote-step-wire.constant";
import { isStepSigned } from "#remote-step/functions/is-step-signed.function";
import { stepSignature } from "#remote-step/functions/step-signature.function";
import type { RemoteStep } from "#remote-step/types/remote-step.type";
import type { RemoteStepHandlerOptions } from "#remote-step/types/remote-step-handler-options.type";

/**
 * A remote step handler.
 *
 * @example
 * export default { fetch: createRemoteStepHandler({ keys: { k1: key }, run: (step) => runOnLocalModel(step) }) };
 */
export function createRemoteStepHandler(
  options: RemoteStepHandlerOptions,
): (request: Request) => Promise<Response> {
  const now = options.now ?? Date.now;
  return async (request) => {
    if (request.method !== "POST") return new Response(null, { status: 405 });
    const kid = request.headers.get(REMOTE_STEP_WIRE.kidHeader) ?? "";
    const key = Object.hasOwn(options.keys, kid) ? options.keys[kid] : undefined;
    const body = await request.text();
    if (key === undefined || !(await isStepSigned(key, request.headers, body, now())))
      return new Response(null, { status: 401 });
    let step: RemoteStep;
    try {
      step = JSON.parse(body) as RemoteStep;
    } catch {
      return new Response(null, { status: 400 });
    }
    if (step.v !== 1 || !Array.isArray(step.messages)) return new Response(null, { status: 400 });
    const answer = JSON.stringify(await options.run(step));
    const time = String(Math.floor(now() / 1000));
    return new Response(answer, {
      status: 200,
      headers: {
        "content-type": "application/json",
        [REMOTE_STEP_WIRE.kidHeader]: kid,
        [REMOTE_STEP_WIRE.timeHeader]: time,
        [REMOTE_STEP_WIRE.signatureHeader]: await stepSignature(key, time, answer),
      },
    });
  };
}
