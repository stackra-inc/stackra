/**
 * Stackra file contract:
 * Purpose: `DocumentBoundaryProps`, the props of the boundary around a drawn experience document: what to draw, and
 *          the notice title shown in its place when the renderer refuses it.
 * Boundary: type only.
 * Runtime: browser
 * Governing contract: ADR 0440 (decision 5).
 */
import type { ReactNode } from "react";

/** The props of `DocumentBoundary`. */
export type DocumentBoundaryProps = {
  /** The document's rendering. */
  readonly children: ReactNode;
  /** The notice title shown when it fails, in the page's language. */
  readonly failedTitle: string;
};
