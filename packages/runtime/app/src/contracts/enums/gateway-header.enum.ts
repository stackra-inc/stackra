/**
 * Stackra file contract:
 * Purpose: `GatewayHeader`, the names of the headers a product's API gateway Worker (STA-3827) sets on a call it
 *          forwards to a service after it verified the caller once: the verified caller itself (`Actor`, the base64url
 *          JSON of the actor and an API key's call options), the timestamp and one-time nonce the signature covers,
 *          and the HMAC itself. The same timestamp, nonce and signature headers sign the gateway's admission request
 *          (`GATEWAY_CALL.admitRoute`), whose payload is its body.
 * Boundary: an `Enum.of` value plus the type of the same name; header names, lower case, all under `x-stackra-gateway-`,
 *           which the gateway drops from every caller's request, so only the gateway itself can send them. The gateway
 *           module gen writes is plain JavaScript with no import and spells the same names; the gen tests pin both.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (amendment of 2026-12-09: the gateway verifies once, the services trust its signed
 *                     caller); ADR 0542 (amendment of 2026-12-09); ADR 0437 (decision 4: the signing keys); STA-3827.
 */
import { Enum } from "@stackra/contracts";

/** The signed gateway headers. */
export const GatewayHeader = Enum.of({
  /** The verified caller: base64url of `{"actor":…,"call":…}` (`GatewayVouchedCall`). Forwarded calls only. */
  Actor: "x-stackra-gateway-actor",
  /** When the gateway signed, Unix seconds. */
  Timestamp: "x-stackra-gateway-timestamp",
  /** A one-time value the gateway mints per signature; the service claims it, so a replay is refused. */
  Nonce: "x-stackra-gateway-nonce",
  /** The base64url HMAC-SHA256 over the `GatewaySignatureInput` (`signGatewayMessage`). */
  Signature: "x-stackra-gateway-signature",
});

/** One of the header names above. */
export type GatewayHeader = Enum.Value<typeof GatewayHeader>;
