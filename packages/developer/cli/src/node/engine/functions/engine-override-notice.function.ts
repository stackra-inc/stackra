/**
 * Stackra file contract:
 * Purpose: `engineOverrideNotice(binary)`, the loud line printed whenever `STACKRA_ENGINE_BINARY` replaces the
 *          delivered engine, so a developer never forgets the override is on.
 * Boundary: pure text; user-facing, so it says "the engine".
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 5 (V6: one engine path; an override is development only).
 */

/**
 * The override warning.
 *
 * @param binary - the overriding binary.
 * @example
 * engineOverrideNotice("/opt/engine/bin/encore");
 */
export function engineOverrideNotice(binary: string): string {
  return (
    `stackra: WARNING: STACKRA_ENGINE_BINARY is set, so this run uses the engine at ${binary} ` +
    "instead of the pinned, verified copy. Use this for development only; unset it to go back."
  );
}
