/**
 * Stackra file contract:
 * Purpose: `RequirementCheckResult`, the last automatic check of a requirement: whether it passed, the server's stable
 *          code, an optional explanation written for the member, and when it ran.
 * Boundary: types only. The `message` is text the requirement catalogue wrote for people; `code` is shown only as a
 *           reference and never parsed by the component.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12); STA-3735.
 */
import type { LocalizedText } from "#contracts/types/localized-text.type";

/** The last automatic check of a requirement. */
export interface RequirementCheckResult {
  /** True when the check passed. */
  readonly passed: boolean;
  /** The server's stable code for the result, for example `support_url.unreachable`. */
  readonly code: string;
  /** What the result means and what to do, per locale, or null. */
  readonly message: LocalizedText | null;
  /** When the check ran, as an ISO 8601 date and time. */
  readonly at: string;
}
