/**
 * Stackra file contract:
 * Purpose: `AssistantDataPartType`, the AI SDK part type of each assistant data part: `data-assistant-<kind>`.
 * Boundary: a type only; the data of one AI SDK data part, drawn by the host's renderer, never markup from the
 *           model.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); ADR 0504 (module UI kits).
 */
import type { AssistantPartKind } from "#contracts/enums/assistant-part-kind.enum";

/** The `type` of an assistant data part on the wire. */
export type AssistantDataPartType = `data-assistant-${AssistantPartKind}`;
