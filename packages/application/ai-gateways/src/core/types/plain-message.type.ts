/**
 * Stackra file contract:
 * Purpose: `PlainMessage`, one prompt message as a gateway sends it on: the role and its text.
 * Boundary: a type only. Text parts only: files and tool parts are not carried by these gateways yet.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */

/** One message as role and text. */
export interface PlainMessage {
  /** Who wrote it. */
  readonly role: "system" | "user" | "assistant" | "tool";

  /** The message's text, its text parts joined. */
  readonly content: string;
}
