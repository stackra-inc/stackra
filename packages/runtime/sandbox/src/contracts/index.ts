/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./contracts` entry of @stackra/sandbox (the `SandboxFetchProxy`, `SandboxHost` and
 *          egress gateway ports and the types they use) until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. The leaf entry: it imports no other entry of this package
 *           (ADR 0294 decision 15).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0543.
 */
export { EgressAuditSink } from "#contracts/ports/egress-audit-sink.port";
export { EgressCredentialSource } from "#contracts/ports/egress-credential-source.port";
export { EgressPolicySource } from "#contracts/ports/egress-policy-source.port";
export { SandboxFetchProxy } from "#contracts/ports/sandbox-fetch-proxy.port";
export { SandboxHost } from "#contracts/ports/sandbox-host.port";
export type { EgressAuditEntry } from "#contracts/types/egress-audit-entry.type";
export type { EgressCredential } from "#contracts/types/egress-credential.type";
export type { EgressDenialReason } from "#contracts/types/egress-denial-reason.type";
export type { EgressPolicy } from "#contracts/types/egress-policy.type";
export type { SandboxExecRequest } from "#contracts/types/sandbox-exec-request.type";
export type { SandboxExecResult } from "#contracts/types/sandbox-exec-result.type";
export type { SandboxExposedPort } from "#contracts/types/sandbox-exposed-port.type";
export type { SandboxFetchRequest } from "#contracts/types/sandbox-fetch-request.type";
export type { SandboxFetchResponse } from "#contracts/types/sandbox-fetch-response.type";
export type { SandboxFileEntry } from "#contracts/types/sandbox-file-entry.type";
export type { SandboxOutputChunk } from "#contracts/types/sandbox-output-chunk.type";
export type { SandboxRef } from "#contracts/types/sandbox-ref.type";
export type { SandboxSnapshotRef } from "#contracts/types/sandbox-snapshot-ref.type";
export type { SandboxSpec } from "#contracts/types/sandbox-spec.type";
