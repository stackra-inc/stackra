/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./node` entry of @stackra/errors, the process-level error handlers (ADR 0232 decision
 *          6), until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Node only: it reads `process`.
 * Runtime: node
 * Governing contract: ADR 0232 (decision 6; amendment of 2026-12-09); ADR 0294 (decision 15).
 */
export { installProcessErrorHandlers } from "#node/functions/install-process-error-handlers.function";
export type { ProcessErrorHandlerOptions } from "#node/types/process-error-handler-options.type";
