/**
 * Stackra file contract:
 * Purpose: `DocumentBoundary`, the error boundary around the page's experience document: a document the renderer
 *          refuses (an unknown block, an invalid tree) shows a notice in its place, and the header, the sections and
 *          the rest of the site keep working.
 * Boundary: renders only; the error goes to the developer console, never into the page. A class component, since
 *           React offers error boundaries only as classes.
 * Runtime: browser
 * Governing contract: ADR 0440 (decision 5); ADR 0305 (class components).
 */
import { Alert } from "@stackra/ui/react";
import { Component, type ErrorInfo, type ReactNode } from "react";

import type { DocumentBoundaryProps } from "./document-boundary.props";

/** Keeps a refused document from blanking the page. */
export class DocumentBoundary extends Component<
  DocumentBoundaryProps,
  { readonly failed: boolean }
> {
  /** Whether the document failed to render: false until a render error, then the notice shows. */
  override state = { failed: false };

  /** A render error switches to the notice. */
  static getDerivedStateFromError(): { readonly failed: boolean } {
    return { failed: true };
  }

  /** Reports the refusal to the developer console. */
  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    // oxlint-disable-next-line no-console -- the only channel for a refused document in the browser
    console.error("The page's document did not render", error, info.componentStack);
  }

  /** The document, or the notice. */
  override render(): ReactNode {
    return this.state.failed ? (
      <Alert tone="danger" title={this.props.failedTitle} />
    ) : (
      this.props.children
    );
  }
}
