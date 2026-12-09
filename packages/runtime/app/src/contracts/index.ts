/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./contracts` entry of @stackra/app for the edge: the signed headers the edge Worker
 *          forwards and the API pipeline checks, the inputs the two signatures cover, the signing keys and seen-nonce ports
 *          the guard reads, the KV key prefixes and the KV writer port, the issuer key port the bearer-token guard reads, until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing; every file here is a leaf and imports nothing from the other
 *           folders. The package's `./contracts` export, `#contracts/*` import and tsdown entry are the owner's to add.
 * Runtime: isomorphic
 * Governing contract: ADR 0117 (decision 2); ADR 0294 (decision 15); ADR 0437 (not yet landed; draft in the app-shells handover, edge and extension sections 5 and 15;
 *                     decision 4: two keys, replay refusal).
 */
export { EdgeHeader } from "#contracts/enums/edge-header.enum";
// The KV prefixes and writer port live in @stackra/contracts since STA-3917 (so Runway need not install the app
// runtime); re-exported here so existing imports keep working.
export { EdgeKvPrefix, EdgeKvWriter } from "@stackra/contracts";
export { EdgeNonceStore } from "#contracts/ports/edge-nonce-store.port";
export { EdgeSigningKeys } from "#contracts/ports/edge-signing-keys.port";
export { GatewayHeader } from "#contracts/enums/gateway-header.enum";
export { JsonWebKeys } from "#contracts/ports/json-web-keys.port";
export type { EdgeHeaderSignatureInput } from "#contracts/types/edge-header-signature-input.type";
export type { EdgeSignatureInput } from "#contracts/types/edge-signature-input.type";
export type { GatewaySignatureInput } from "#contracts/types/gateway-signature-input.type";
