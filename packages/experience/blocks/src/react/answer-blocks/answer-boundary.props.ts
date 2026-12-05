/**
 * Stackra file contract:
 * Purpose: `AnswerBoundaryProps`, the props of `AnswerBoundary` in `answer-boundary.tsx`.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (amendment of 2026-12-05).
 */
import type { ReactNode } from "react";

/** Props of `AnswerBoundary`. */
export interface AnswerBoundaryProps {
  /** The answer's drawing. */
  readonly children?: ReactNode;
  /** What stands in when the drawing throws. */
  readonly fallback: ReactNode;
}
