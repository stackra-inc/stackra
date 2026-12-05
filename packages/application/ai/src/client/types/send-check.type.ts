/**
 * Stackra file contract:
 * Purpose: `SendCheck`, the result of checking a send before it is written: the trimmed text to send (and, once
 *          written, the `clientId` the server's `refused` names), or why it is
 *          refused (empty, too long, offline, busy with a running answer, or closed).
 * Boundary: a type only; `checkSend` returns it and `AssistantClient.send` passes it back.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 13); the approved kit plan, section 4.1 (the send rule).
 */

/** Whether a send may go, and why not. */
export type SendCheck =
  | { readonly ok: true; readonly text: string; readonly clientId?: string | undefined }
  | { readonly ok: false; readonly reason: "empty" | "too_long" | "offline" | "busy" | "closed" };
