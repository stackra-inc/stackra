/**
 * Stackra file contract:
 * Purpose: the `SandboxHost` port: tenant container sandboxes for agent work (ADR 0543). It creates a sandbox from a
 *          pinned image and a size class, runs commands with streamed output, an exit code and a time limit, reads,
 *          writes and lists files, exposes a port to the platform's proxy, takes and restores snapshots, and destroys
 *          the sandbox when the task ends.
 * Boundary: an abstract class that is its own token, keyed `sandbox.SandboxHost` (the `SandboxProvider` ADR 0287
 *           planned). Drivers: `none` (the default: refuses, so nothing runs until a deployment binds a provider),
 *           `memory` (unit tests), `docker` (local runs, the conformance suite and CI, never tenant work in production),
 *           `daytona` (the managed fallback) and `cloudflare_containers` (production, on the Workers target). Every
 *           driver passes the shared conformance suite (`runSandboxHostConformance`, `./testing`). A sandbox has no
 *           direct network: its traffic leaves through `spec.egressProxy`, and a driver that cannot force that refuses
 *           to create. Paths are absolute inside the sandbox. A command that fails is a result, not a rejection; a
 *           rejection is `SandboxHostNotFoundError` (an unknown or destroyed sandbox or snapshot), `SandboxHostFailedError`
 *           (the provider failed; retryable) or `SandboxHostUnavailableError` (no provider is bound). Audit and
 *           metering of each call belong to the caller (ADR 0543 decisions 6 and 8), which knows the principal. A
 *           leaf file: it imports nothing outside `src/contracts` but the `Port` base.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decisions 2 to 5); ADR 0287 (decisions 1, 2 and 4, as amended); ADR 0142 (drivers
 *                     behind ports); ADR 0263 (ports resolve by type).
 */
import { Port } from "@stackra/contracts";

import type { SandboxExecRequest } from "#contracts/types/sandbox-exec-request.type";
import type { SandboxExecResult } from "#contracts/types/sandbox-exec-result.type";
import type { SandboxExposedPort } from "#contracts/types/sandbox-exposed-port.type";
import type { SandboxFileEntry } from "#contracts/types/sandbox-file-entry.type";
import type { SandboxRef } from "#contracts/types/sandbox-ref.type";
import type { SandboxSnapshotRef } from "#contracts/types/sandbox-snapshot-ref.type";
import type { SandboxSpec } from "#contracts/types/sandbox-spec.type";

/**
 * Runs tenant agent work in container sandboxes.
 *
 * @example
 * const ref = await host.create(spec);
 * try {
 *   await host.writeFile(ref, "/workspace/hello.txt", "hi\n");
 *   const result = await host.exec(ref, { command: ["cat", "/workspace/hello.txt"], timeoutMs: 10_000 });
 * } finally {
 *   await host.destroy(ref);
 * }
 */
export abstract class SandboxHost extends Port {
  /** Type-only port key, so `DriverName<SandboxHost>` narrows to this port's drivers. */
  declare readonly "~key": "sandbox.SandboxHost";

  /**
   * Creates a sandbox for one task and resolves once it accepts commands.
   *
   * @throws SandboxHostFailedError when the provider could not create it.
   */
  abstract create(spec: SandboxSpec): Promise<SandboxRef>;

  /**
   * Runs `request.command` in the sandbox and resolves when it ends or its time limit kills it.
   *
   * @throws SandboxHostNotFoundError when the sandbox is unknown or destroyed.
   */
  abstract exec(ref: SandboxRef, request: SandboxExecRequest): Promise<SandboxExecResult>;

  /**
   * The contents of the file at `path`.
   *
   * @throws SandboxHostNotFoundError when the sandbox or the file does not exist.
   */
  abstract readFile(ref: SandboxRef, path: string): Promise<Uint8Array>;

  /** Writes `data` to the file at `path`, creating its folders and replacing what was there. */
  abstract writeFile(ref: SandboxRef, path: string, data: Uint8Array | string): Promise<void>;

  /**
   * The entries of the folder at `path`, one level deep, sorted by path.
   *
   * @throws SandboxHostNotFoundError when the sandbox or the folder does not exist.
   */
  abstract listFiles(ref: SandboxRef, path: string): Promise<SandboxFileEntry[]>;

  /** Makes `port` reachable by the platform's proxy; the upstream address never reaches a user. */
  abstract expose(ref: SandboxRef, port: number): Promise<SandboxExposedPort>;

  /** Takes a snapshot of the sandbox's filesystem, which `restore` makes a new sandbox from. */
  abstract snapshot(ref: SandboxRef): Promise<SandboxSnapshotRef>;

  /**
   * Creates a sandbox for `spec` holding the filesystem of `snapshot`.
   *
   * @throws SandboxHostNotFoundError when the snapshot is unknown or belongs to another tenant.
   */
  abstract restore(snapshot: SandboxSnapshotRef, spec: SandboxSpec): Promise<SandboxRef>;

  /** Stops the sandbox and deletes it; destroying one already gone does nothing. */
  abstract destroy(ref: SandboxRef): Promise<void>;
}
