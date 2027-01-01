/**
 * Stackra file contract:
 * Purpose: `parseGatewayActor(value)`, the `GatewayVouchedCall` a product API gateway's `GatewayHeader.Actor` value
 *          holds (STA-3827): base64url of UTF-8 JSON `{"actor":{…},"call":{…}}`, decoded and checked for the shape a
 *          call can run as (an actor with a string `kind` and `id`; a `call`, when present, an object).
 * Boundary: pure; answers `undefined` for anything else, never throws. It is called only after the signature over the
 *           very same value verified, so the shape check guards against a gateway bug, not a forger.
 * Runtime: node
 * Governing contract: ADR 0209 (amendment of 2026-12-09); STA-3827.
 */
import type { Actor } from "@stackra/contracts";

import type { GatewayVouchedCall } from "#server/types/gateway-vouched-call.type";
import type { KeyCallOptions } from "#server/types/key-call-options.type";

/** Whether `value` is a plain object. */
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The vouched call in `value`, or `undefined` when it is not one.
 *
 * @example
 * parseGatewayActor(headers.get(GatewayHeader.Actor) ?? ""); // { actor: { kind: "user", id: "usr_…" } }
 */
export function parseGatewayActor(value: string): GatewayVouchedCall | undefined {
  let parsed: unknown;
  try {
    const binary = atob(value.replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(binary, (char) => char.codePointAt(0) ?? 0);
    parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return undefined;
  }
  if (!isObject(parsed) || !isObject(parsed["actor"])) return undefined;
  const actor = parsed["actor"];
  if (typeof actor["kind"] !== "string" || typeof actor["id"] !== "string") return undefined;
  const call = parsed["call"];
  if (call !== undefined && !isObject(call)) return undefined;
  return call === undefined
    ? { actor: actor as unknown as Actor }
    : { actor: actor as unknown as Actor, call: call as unknown as KeyCallOptions };
}
