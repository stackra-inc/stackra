/**
 * Stackra file contract:
 * Purpose: `EdgeHeaderGuard`, the first check of ADR 0437's server-check order: a `RequestGuard` that trusts
 *          the edge Worker's identity headers only with a valid HMAC under one of the active signing keys (two during
 *          a rotation), a timestamp inside the validity window and a request id not seen inside it. A request that
 *          carries any edge header (an identity header, the signature, the request id or the timestamp) must verify;
 *          one that carries none is not edge traffic (a service call, a cross-app delivery, a provider's webhook) and
 *          goes on to authentication or its endpoint's own signature check. A typed Encore call (marked in
 *          `TYPED_EDGE_REQUESTS` by `serveTypedCall`) that carries the Worker's header-only signature is verified by it
 *          instead (STA-2946: the identity headers, the public host, the request id, the timestamp, the method and the
 *          path; no body, which a typed endpoint's guards never see); every other request, raw mode's included, is
 *          verified by the body signature, and a header-only signature on it counts for nothing.
 * Boundary: stateless; the keys come from the bound `EdgeSigningKeys` and the seen ids from the bound `EdgeNonceStore`
 *           (both configuration: the driver is chosen by wiring). Every failure is one `EdgeSignatureInvalidError`.
 *           The nonce is claimed only after the signature verifies, so unsigned traffic cannot fill the store. Replays
 *           are refused per instance with the `memory` nonce store and across every instance with `cache` (a shared
 *           `Cache.add`); a store that cannot claim rejects the check, never lets it through. The validity window is a getter a host
 *           overrides (ADR 0306). Rate limits, CSRF and the later checks of the order are other guards and the actions
 *           pipeline, not this one; a request with no edge header is authenticated there (ADR 0437 note of 2026-11-09).
 *           A verified request's signed tenant is recorded in `VERIFIED_EDGE_SCOPE`, keyed by the request.
 *           It also checks the caller a product's API gateway vouches for (STA-3827): a request carrying any
 *           `x-stackra-gateway-*` header must carry the gateway's signature over its method, path and caller
 *           (`verifyGatewayMessage`, the same keys, window and nonce store), and only then is the caller recorded in
 *           `GATEWAY_VOUCHED_CALLS` for `serveGuardedCall`. The gateway drops those headers from every caller's request,
 *           so only it can send them; a request with none is checked as before. Both checks run, in that order, on a
 *           request that carries both kinds of header (an edge Worker in front of the gateway).
 * Runtime: node
 * Governing contract: ADR 0437 (decisions 4 and 8; Enforcement; STA-2946 note of 2026-11-30: header-only signing for
 *                     typed routes); ADR 0457 (RequestGuard); ADR 0306 (overrides); ADR 0209 (amendment of 2026-12-09:
 *                     the gateway's signed caller); STA-3827.
 */
import { createHash, timingSafeEqual } from "node:crypto";

import { Enum, isPublicId } from "@stackra/contracts";

import { EdgeHeader } from "#contracts/enums/edge-header.enum";
import { GatewayHeader } from "#contracts/enums/gateway-header.enum";
import type { EdgeNonceStore } from "#contracts/ports/edge-nonce-store.port";
import type { EdgeSigningKeys } from "#contracts/ports/edge-signing-keys.port";
import { GATEWAY_CALL } from "#core/constants/gateway-call.constant";
import { signEdgeHeaders } from "#core/functions/sign-edge-headers.function";
import { signEdgeRequest } from "#core/functions/sign-edge-request.function";
import { RequestGuard } from "#server/bases/request-guard.base";
import { GATEWAY_VOUCHED_CALLS } from "#server/constants/gateway-vouched-calls.constant";
import { TYPED_EDGE_REQUESTS } from "#server/constants/typed-edge-requests.constant";
import { VERIFIED_EDGE_SCOPE } from "#server/constants/verified-edge-scope.constant";
import { EdgeSignatureInvalidError } from "#server/errors/edge-signature-invalid.error";
import { parseGatewayActor } from "#server/functions/parse-gateway-actor.function";
import { verifyGatewayMessage } from "#server/functions/verify-gateway-message.function";

/**
 * Verifies the signed edge headers on every inbound request.
 *
 * @example
 * // a host override, src/overrides/app/edge-header.guard.ts
 * export class EdgeHeaderGuard extends BaseEdgeHeaderGuard {
 *   override get maxAge() { return 30; }
 * }
 */
export class EdgeHeaderGuard extends RequestGuard {
  /** The active signing secrets. */
  private readonly keys: EdgeSigningKeys;

  /** The request ids already accepted. */
  private readonly nonces: EdgeNonceStore;

  /**
   * @param keys - the bound signing-key provider.
   * @param nonces - the bound seen-request-id store.
   */
  constructor(keys: EdgeSigningKeys, nonces: EdgeNonceStore) {
    super();
    this.keys = keys;
    this.nonces = nonces;
  }

  /** First in ADR 0437's order: before origin, CSRF, rate limits and authentication. */
  override get order(): number {
    return -100;
  }

  /** How old a signature may be, in seconds, either side of now (ADR 0437: 60 by default). */
  get maxAge(): number {
    return 60;
  }

  /**
   * Lets `request` through when its edge signature holds.
   *
   * @throws EdgeSignatureInvalidError when a request carrying an edge header has no signature, or one that is wrong,
   *         stale or replayed, or when its signed scope is not a tenant's public id (`scp_…`), or a typed call's
   *         header-only signature comes without the signed host header.
   * @remarks A verified request's signed tenant is recorded in `VERIFIED_EDGE_SCOPE` for `serveGuardedCall`, and a
   *          gateway-verified caller in `GATEWAY_VOUCHED_CALLS`.
   */
  async check(request: Request): Promise<void> {
    const url = new URL(request.url);
    await this.checkGateway(request, url);
    const header = (name: EdgeHeader) => request.headers.get(name);
    // no edge header at all: not edge traffic, so authentication (or the endpoint's own signature) decides
    if (Enum.values(EdgeHeader).every((name) => header(name) === null)) return;
    // a typed Encore call's guards see no body, so the header-only signature is checked there when the Worker sent
    // one (STA-2946); every other request is checked by the body signature, as before
    const headerSignature = TYPED_EDGE_REQUESTS.has(request)
      ? header(EdgeHeader.HeaderSignature)
      : null;
    const signature = headerSignature ?? header(EdgeHeader.Signature);
    if (signature === null) throw EdgeSignatureInvalidError.create();
    const product = header(EdgeHeader.Product);
    const surface = header(EdgeHeader.Surface);
    const realm = header(EdgeHeader.Realm);
    const requestId = header(EdgeHeader.RequestId);
    const timestamp = Number(header(EdgeHeader.Timestamp) ?? Number.NaN);
    if (product === null || surface === null || realm === null || requestId === null)
      throw EdgeSignatureInvalidError.create();
    if (!Number.isInteger(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > this.maxAge)
      throw EdgeSignatureInvalidError.create();
    const scope = header(EdgeHeader.Scope);
    const path = url.pathname + url.search;
    let sign: (secret: string) => Promise<string>;
    if (headerSignature === null) {
      const body = new Uint8Array(await request.clone().arrayBuffer());
      const input = {
        scope,
        product,
        surface,
        realm,
        requestId,
        timestamp,
        method: request.method,
        path,
        bodyHash: createHash("sha256").update(body).digest("hex"),
      };
      sign = (secret) => signEdgeRequest(input, secret);
    } else {
      const host = header(EdgeHeader.Host);
      if (host === null) throw EdgeSignatureInvalidError.create();
      const input = {
        scope,
        product,
        surface,
        realm,
        host,
        requestId,
        timestamp,
        method: request.method,
        path,
      };
      sign = (secret) => signEdgeHeaders(input, secret);
    }
    const given = Buffer.from(signature);
    let valid = false;
    for (const secret of await this.keys.active()) {
      const expected = Buffer.from(await sign(secret));
      // every key is tried, so the time taken does not say which one matched
      if (expected.length === given.length && timingSafeEqual(expected, given)) valid = true;
    }
    if (!valid) throw EdgeSignatureInvalidError.create();
    // twice the window: a timestamp may sit up to maxAge either side of now
    if (!(await this.nonces.claim(requestId, this.maxAge * 2)))
      throw EdgeSignatureInvalidError.create();
    // only now is the tenant the Worker resolved from the host trusted (ADR 0437); a signed scope that is not a
    // tenant's public id fails closed, never as a call with no tenant
    if (scope !== null) {
      if (!isPublicId(scope, "scp")) throw EdgeSignatureInvalidError.create();
      VERIFIED_EDGE_SCOPE.set(request, scope);
    }
  }

  /**
   * Records the caller the product's API gateway vouches for on `request`, when it carries a gateway header.
   *
   * @throws EdgeSignatureInvalidError when a gateway header comes without a valid, fresh, unused gateway signature over
   *         the request's method, path and caller, or with a caller that is not one.
   */
  private async checkGateway(request: Request, url: URL): Promise<void> {
    // no gateway header at all: not a gateway-verified call, so the service verifies the credential itself
    if (Enum.values(GatewayHeader).every((name) => request.headers.get(name) === null)) return;
    const payload = request.headers.get(GatewayHeader.Actor);
    if (payload === null) throw EdgeSignatureInvalidError.create();
    const signed = await verifyGatewayMessage(
      request.headers,
      {
        label: GATEWAY_CALL.labels.actor,
        method: request.method,
        path: url.pathname + url.search,
        payload,
      },
      { keys: this.keys, nonces: this.nonces, maxAge: this.maxAge },
    );
    if (!signed) throw EdgeSignatureInvalidError.create();
    const vouched = parseGatewayActor(payload);
    if (vouched === undefined) throw EdgeSignatureInvalidError.create();
    GATEWAY_VOUCHED_CALLS.set(request, vouched);
  }
}
