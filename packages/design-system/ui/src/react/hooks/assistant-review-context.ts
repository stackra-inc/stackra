/**
 * Stackra file contract:
 * Purpose: `AssistantReviewContext`, the names of the form fields the assistant filled that the person has not checked yet; a
 *          text field whose `name` is listed shows the "Filled by AI, check it" marker.
 * Boundary: the context only; the `Form` fills it when the person applies the assistant's fill and empties it on Keep all or
 *           Undo.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (form fill: filled fields marked for review); ADR 0021.
 */
import { createContext } from "react";

/** The field names awaiting the person's check. */
export const AssistantReviewContext = createContext<ReadonlySet<string>>(new Set());
