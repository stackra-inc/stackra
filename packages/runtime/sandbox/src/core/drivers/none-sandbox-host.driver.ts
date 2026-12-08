/**
 * Stackra file contract:
 * Purpose: `NoneSandboxHostDriver`, the `none` driver of `SandboxHost` and the default: no container sandbox provider
 *          is bound, so every call refuses with `SandboxHostUnavailableError` naming the operation.
 * Boundary: holds nothing and reaches nothing. It is the default so that a deployment runs no tenant code in a
 *           container until its Runway config names a provider (`sandbox.host`), and so on-prem and air-gapped installs
 *           answer plainly (ADR 0543 decision 9). Web-standard, so it runs on every target.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decisions 3 and 9); ADR 0266 (a driver per port, chosen by config).
 */
import { Driver } from "@stackra/container";

import { SandboxHost } from "#contracts/index";
import type {
  SandboxExecResult,
  SandboxExposedPort,
  SandboxFileEntry,
  SandboxRef,
  SandboxSnapshotRef,
} from "#contracts/index";
import { SandboxHostUnavailableError } from "#core/errors/sandbox-host-unavailable.error";

/** Refuses `operation`. */
const refuse = (operation: string): Promise<never> =>
  Promise.reject(SandboxHostUnavailableError.create({ operation }));

/**
 * No provider: every call refuses.
 *
 * @example
 * // runway.yaml: config.sandbox.host = none (the default)
 * await new NoneSandboxHostDriver().create(spec); // rejects with sandbox_host_unavailable
 */
export class NoneSandboxHostDriver extends Driver(SandboxHost) {
  /** Implements `SandboxHost.create`; refuses. */
  create(): Promise<SandboxRef> {
    return refuse("create");
  }

  /** Implements `SandboxHost.exec`; refuses. */
  exec(): Promise<SandboxExecResult> {
    return refuse("exec");
  }

  /** Implements `SandboxHost.readFile`; refuses. */
  readFile(): Promise<Uint8Array> {
    return refuse("readFile");
  }

  /** Implements `SandboxHost.writeFile`; refuses. */
  writeFile(): Promise<void> {
    return refuse("writeFile");
  }

  /** Implements `SandboxHost.listFiles`; refuses. */
  listFiles(): Promise<SandboxFileEntry[]> {
    return refuse("listFiles");
  }

  /** Implements `SandboxHost.expose`; refuses. */
  expose(): Promise<SandboxExposedPort> {
    return refuse("expose");
  }

  /** Implements `SandboxHost.snapshot`; refuses. */
  snapshot(): Promise<SandboxSnapshotRef> {
    return refuse("snapshot");
  }

  /** Implements `SandboxHost.restore`; refuses. */
  restore(): Promise<SandboxRef> {
    return refuse("restore");
  }

  /** Implements `SandboxHost.destroy`; refuses. */
  destroy(): Promise<void> {
    return refuse("destroy");
  }
}
