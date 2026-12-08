/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./node` entry of @stackra/sandbox (the process-isolated `SandboxPool`, the body of its
 *          processes, the TypeScript step compiler, the `docker` and `daytona` `SandboxHost` drivers, and the egress
 *          gateway's HTTP forward proxy) until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Node only: child processes and Node's type stripping. The IPC
 *           fetch proxy and the pool's message types stay internal.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 15); ADR 0434 (decisions 2 and 3); the STA-347 stand-in barrel decision;
 *                     ADR 0543.
 */
export { compileTypeScriptStep } from "#node/functions/compile-typescript-step.function";
export { serveSandboxChild } from "#node/functions/serve-sandbox-child.function";
export { SandboxPool } from "#node/services/sandbox-pool.service";
export type { SandboxPoolOptions } from "#node/types/sandbox-pool-options.type";
export { DaytonaSandboxHostDriver } from "#node/drivers/daytona-sandbox-host.driver";
export { DockerSandboxHostDriver } from "#node/drivers/docker-sandbox-host.driver";
export { serveEgressProxy } from "#node/functions/serve-egress-proxy.function";
export type { EgressProxyOptions } from "#node/types/egress-proxy-options.type";
