/**
 * Stackra file contract:
 * Purpose: `AnswerBoundary`, the error boundary around one answer document: when the document renderer refuses a
 *          node (an unknown block, props its schema refuses), the answer shows a "part not shown" line instead, and the
 *          rest of the conversation stays.
 * Boundary: a React class component, because only a class catches a render error. It shows the fallback and never the
 *           error's text, which may name a block or a prop (ADR 0538, amendment of 2026-12-05: a skipped part is
 *           always shown, never silently).
 * Runtime: browser
 * Governing contract: ADR 0538 (decision 22, amendment of 2026-12-05).
 */
import { Component, type ReactNode } from "react";

import type { AnswerBoundaryProps } from "#react/answer-blocks/answer-boundary.props";

/** Catches a refused answer document. */
export class AnswerBoundary extends Component<AnswerBoundaryProps, { readonly failed: boolean }> {
  /** Nothing failed yet. */
  override state = { failed: false };

  /**
   * The state after a child threw.
   *
   * @example
   * AnswerBoundary.getDerivedStateFromError(); // { failed: true }
   */
  static getDerivedStateFromError(): { readonly failed: boolean } {
    return { failed: true };
  }

  /** The children, or the fallback once a child threw. */
  override render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
