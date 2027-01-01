/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `.` entry of @stackra/sandbox (the `Sandbox` service, its refusals and the request,
 *          language, limits and result types; the `SandboxConfig` and its shape; the `EgressGateway` service and its
 *          request and response types; the `none` and `memory` `SandboxHost` drivers; the egress gateway's fetch proxy,
 *          policy, credential and audit drivers; and the proxy token helpers) until `stackra gen` writes the entry
 *          barrels (STA-339).
 * Boundary: names each re-export and declares nothing. The ports and their types are `./contracts`'; the Docker and
 *           Daytona drivers and the HTTP egress proxy are `./node`'s; the Cloudflare Containers driver is
 *           `./worker`'s.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0127 2026-10-24 note;
 *                     ADR 0543.
 */
export { SandboxCodeFailedError } from "#core/errors/sandbox-code-failed.error";
export { SandboxLimitExceededError } from "#core/errors/sandbox-limit-exceeded.error";
export { Sandbox } from "#core/services/sandbox.service";
export type { SandboxLanguage } from "#core/types/sandbox-language.type";
export type { SandboxLimit } from "#core/types/sandbox-limit.type";
export type { SandboxLimits } from "#core/types/sandbox-limits.type";
export type { SandboxRequest } from "#core/types/sandbox-request.type";
export type { SandboxResult } from "#core/types/sandbox-result.type";
export { SandboxConfig } from "#config/sandbox.config";
export { EgressGatewaySandboxFetchProxyDriver } from "#core/drivers/egress-gateway-sandbox-fetch-proxy.driver";
export { LogEgressAuditSinkDriver } from "#core/drivers/log-egress-audit-sink.driver";
export { MemoryEgressAuditSinkDriver } from "#core/drivers/memory-egress-audit-sink.driver";
export { MemoryEgressCredentialSourceDriver } from "#core/drivers/memory-egress-credential-source.driver";
export { MemoryEgressPolicySourceDriver } from "#core/drivers/memory-egress-policy-source.driver";
export { MemorySandboxHostDriver } from "#core/drivers/memory-sandbox-host.driver";
export { NoneEgressCredentialSourceDriver } from "#core/drivers/none-egress-credential-source.driver";
export { NoneSandboxHostDriver } from "#core/drivers/none-sandbox-host.driver";
export { EgressDeniedError } from "#core/errors/egress-denied.error";
export { SandboxHostFailedError } from "#core/errors/sandbox-host-failed.error";
export { SandboxHostNotFoundError } from "#core/errors/sandbox-host-not-found.error";
export { SandboxHostUnavailableError } from "#core/errors/sandbox-host-unavailable.error";
export { egressProxyToken } from "#core/functions/egress-proxy-token.function";
export { egressProxyUrl } from "#core/functions/egress-proxy-url.function";
// The floor and the host matcher moved to @stackra/egress (ADR 0546); re-exported so imports of this entry still work.
export { isFloorHost, matchesHost } from "@stackra/egress";
export { SandboxOptions } from "#core/schemas/sandbox-options.schema";
export { EgressGateway } from "#core/services/egress-gateway.service";
export type { EgressRequest } from "#core/types/egress-request.type";
export type { EgressResponse } from "#core/types/egress-response.type";
