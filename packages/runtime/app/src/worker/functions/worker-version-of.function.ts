/**
 * Stackra file contract:
 * Purpose: `workerVersionOf(env, binding)`, the running Worker version's id from its `version_metadata` binding, or
 *          `undefined` when the binding is missing or holds no id. `createWorkerService` stamps it on every answer and
 *          `createWorkerBundle` answers it on the bundle's version route, so both read it the same way.
 * Boundary: pure; reads the one binding and never throws.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 1 and 9, amendment of 2026-12-08); STA-3622.
 */

/**
 * Reads the version id the `version_metadata` binding holds.
 *
 * @param env - the Worker's raw bindings.
 * @param binding - the name of the version metadata binding.
 * @returns the id, or `undefined` when the binding is not bound or holds no non-empty id.
 * @example
 * workerVersionOf({ CF_VERSION_METADATA: { id: "v1" } }, "CF_VERSION_METADATA"); // "v1"
 */
export function workerVersionOf(
  env: Readonly<Record<string, unknown>>,
  binding: string,
): string | undefined {
  const metadata = env[binding];
  const id =
    typeof metadata === "object" && metadata !== null
      ? (metadata as { readonly id?: unknown }).id
      : undefined;
  return typeof id === "string" && id !== "" ? id : undefined;
}
