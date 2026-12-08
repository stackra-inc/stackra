/**
 * Stackra file contract:
 * Purpose: `SandboxHostConformanceOptions`, how `runSandboxHostConformance` runs against one driver: the spec it creates
 *          each sandbox from (the driver's own image, region and egress proxy), the work folder, and the cases the
 *          driver documents it cannot meet.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (Enforcement: the conformance suite); ADR 0142.
 */
import type { SandboxSpec } from "#contracts/index";

/** How the suite runs. */
export interface SandboxHostConformanceOptions {
  /** The spec of a sandbox of `scopeId` for task `taskId`; its `egressProxy` must name a gateway. */
  readonly spec: (scopeId: string, taskId: string) => SandboxSpec;

  /** The writable work folder inside a sandbox; `/workspace` when absent. */
  readonly workdir?: string;

  /** Case ids the driver documents it cannot meet, with the reason in its own file contract. */
  readonly skip?: readonly string[];
}
