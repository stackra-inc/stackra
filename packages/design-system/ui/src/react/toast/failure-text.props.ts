/**
 * Stackra file contract:
 * Purpose: `FailureTextProps`, the props of the web `FailureText` in `failure-text.tsx`.
 * Boundary: types only; internal, not in the `react` barrel.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3746.
 */
import type { I18nKey } from "@stackra/i18n";

/** Props of FailureText. */
export interface FailureTextProps {
  /** The catalogue key of the word: a failure kind's title or description, or a step's label. */
  readonly word: I18nKey;
}
