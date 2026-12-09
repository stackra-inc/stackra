/**
 * Stackra file contract:
 * Purpose: `isStepUpRefusal(error)`, whether a caught value is the server asking for a newer or stronger sign-in: the
 *          `step_up_required` code of `@stackra/identity`'s `StepUpRequiredError`, on the value itself or on the
 *          `envelope`, `body` or `error` object a client error carries.
 * Boundary: pure and duck-typed, so this package does not depend on `@stackra/errors` or a client; it never reads a
 *           message.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (error envelope); STA-3799 (confirm, then retry).
 */

/** Where a client error carries the envelope it was refused with. */
const LAYERS = Object.freeze(["envelope", "body", "error"] as const);

/**
 * True when `error` asks for a step-up.
 * @example
 * isStepUpRefusal({ code: "step_up_required", category: "unauthenticated" }); // true
 */
export function isStepUpRefusal(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const record = error as Readonly<Record<string, unknown>>;
  return [record, ...LAYERS.map((key) => record[key])].some(
    (layer) =>
      typeof layer === "object" &&
      layer !== null &&
      (layer as Readonly<Record<string, unknown>>)["code"] === "step_up_required",
  );
}
