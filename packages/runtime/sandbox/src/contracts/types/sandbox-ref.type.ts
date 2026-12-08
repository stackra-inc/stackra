/**
 * Stackra file contract:
 * Purpose: `SandboxRef`, the handle `SandboxHost.create` and `restore` give back and every other call of the port takes:
 *          the provider's id of the sandbox and the tenant, task and region it was made for.
 * Boundary: a type only, plain data, safe to store with the task. A driver checks that a ref it is handed is one of its
 *           own live sandboxes (`SandboxHostNotFoundError` otherwise); a ref of another tenant is never trusted by id alone:
 *           the caller authorizes the task first.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decisions 2 and 5).
 */

/**
 * A live sandbox.
 *
 * @example
 * const ref: SandboxRef = { id: "sbx_1f2e", scopeId: "ten_42", taskId: "task_7", region: "eu" };
 */
export interface SandboxRef {
  /** The provider's id of the sandbox. */
  readonly id: string;

  /** The tenant it belongs to. */
  readonly scopeId: string;

  /** The task it serves. */
  readonly taskId: string;

  /** The region it runs in. */
  readonly region: string;
}
