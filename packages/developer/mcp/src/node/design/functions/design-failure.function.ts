/**
 * Stackra file contract:
 * Purpose: `designFailure(code, message, extra?)`, a failed design document: `ok: false`, the error's code and message,
 *          and any extra fields (such as the nearest names), as the stackra-design kit answers.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import type { DesignDocument } from "#node/design/types/design-document.type";

/**
 * A failed document.
 *
 * @param code - a kebab-case failure code, such as `not-found`.
 * @param message - what went wrong and what to do.
 * @param extra - further fields of the answer.
 * @example
 * designFailure("not-found", 'No component named "Buton".', { nearest: ["Button"] });
 */
export function designFailure(
  code: string,
  message: string,
  extra: Readonly<Record<string, unknown>> = {},
): DesignDocument {
  return { ok: false, error: { code, message }, ...extra };
}
