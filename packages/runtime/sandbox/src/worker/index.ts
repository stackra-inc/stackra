/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./worker` entry of @stackra/sandbox (ADR 0542): the `cloudflare_containers`
 *          `SandboxHost` driver and the structural binding types it reads, until `stackra gen` writes the entry
 *          barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Runs in a Worker only: it reads `cloudflare:workers`. Imports
 *           `.` and `./contracts` through their aliases; neither imports it.
 * Runtime: worker
 * Governing contract: ADR 0294 (decision 15); ADR 0127 2026-10-24 note (`./worker` entry); ADR 0542; ADR 0543.
 */
export { CloudflareContainersSandboxHostDriver } from "#worker/drivers/cloudflare-containers-sandbox-host.driver";
export type { CloudflareSandboxStubLike } from "#worker/types/cloudflare-sandbox-stub-like.type";
export type { SandboxNamespaceLike } from "#worker/types/sandbox-namespace-like.type";
export type { SnapshotBucketLike } from "#worker/types/snapshot-bucket-like.type";
