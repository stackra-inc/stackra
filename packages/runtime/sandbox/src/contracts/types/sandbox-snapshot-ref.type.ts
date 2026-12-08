/**
 * Stackra file contract:
 * Purpose: `SandboxSnapshotRef`, the handle of a snapshot `SandboxHost.snapshot` takes of a sandbox's filesystem, which
 *          `restore` makes a new sandbox from.
 * Boundary: a type only, plain data. A snapshot is tenant data: it rests in the tenant's region, encrypted, for the
 *           settings' retention, and is erased with the tenant (ADR 0543 decision 7); `restore` refuses a snapshot of
 *           another tenant.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decisions 2 and 7).
 */

/**
 * The handle of one snapshot, which `restore` takes to start a new sandbox from its files.
 *
 * @example
 * const snapshot: SandboxSnapshotRef = { id: "snap_9a", sandboxId: "sbx_1f2e", scopeId: "ten_42", region: "eu" };
 */
export interface SandboxSnapshotRef {
  /** The provider's id of the snapshot. */
  readonly id: string;

  /** The sandbox it was taken of. */
  readonly sandboxId: string;

  /** The tenant it belongs to. */
  readonly scopeId: string;

  /** The region it rests in. */
  readonly region: string;
}
