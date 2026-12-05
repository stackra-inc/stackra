/**
 * Stackra file contract:
 * Purpose: `plainMessages(prompt)`, a model call's prompt as role-and-text messages for a gateway's wire: the system
 *          text, and each other message's text parts joined.
 * Boundary: pure; non-text parts (files, tool calls and results) are left out, so these gateways serve text turns.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */
import type { PlainMessage } from "#core/types/plain-message.type";
import type { V4CallOptions } from "#core/types/v4-call-options.type";

/**
 * The prompt as plain messages.
 *
 * @example
 * const messages = plainMessages(options.prompt);
 */
export function plainMessages(prompt: V4CallOptions["prompt"]): PlainMessage[] {
  return prompt.map((message) => ({
    role: message.role,
    content:
      typeof message.content === "string"
        ? message.content
        : message.content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join(""),
  }));
}
