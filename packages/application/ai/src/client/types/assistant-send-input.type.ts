/**
 * Stackra file contract:
 * Purpose: `AssistantSendInput`, what `AssistantClient.send` takes: the text, the turn's mode, and the attachments
 *          already uploaded to the product's `FileStore`.
 * Boundary: a type only; the client adds the `clientId` the server de-duplicates by.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 11).
 */
import type { AssistantMode } from "#contracts/wire/assistant-mode.enum";
import type { AttachmentRef } from "#contracts/wire/attachment-ref.type";

/** One turn the person sends: the text, its mode and its attachments. */
export interface AssistantSendInput {
  /** What the person typed. */
  readonly text: string;

  /** The turn's mode; `ask` when absent. */
  readonly mode?: AssistantMode | undefined;

  /** The uploaded attachments; none when absent. */
  readonly attachments?: readonly AttachmentRef[] | undefined;
}
