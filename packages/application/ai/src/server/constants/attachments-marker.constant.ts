/**
 * Stackra file contract:
 * Purpose: `ATTACHMENTS_MARKER`, how the attachments line the server puts before a prompt starts (`[attachments `),
 *          so the history shown back to the person can drop it.
 * Boundary: a constant only; `attachmentsLine` writes it and `withoutAttachments` strips it.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 28; the amendment of 2026-12-05 for the joined branches).
 */

/** How the attachments line starts. */
export const ATTACHMENTS_MARKER = "[attachments ";
