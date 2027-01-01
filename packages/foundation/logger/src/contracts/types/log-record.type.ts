/**
 * Stackra file contract:
 * Purpose: `LogRecord`, one structured log line as a reporter receives it: when, how severe, the event, the channel
 *          derived from the event, the redacted fields, and the ids of the work that wrote it (the request's one
 *          correlation id, the trace and span, the tenant and the actor), so a line joins its request, its span, its
 *          error envelope and its outbox rows by one id.
 * Boundary: a type only. `fields` has already passed redaction, so a reporter writes it as it is and never sees a
 *           masked value. The ids come from the `TelemetryContext` (`ChannelLoggerDriver` adds them; a caller never
 *           passes them) and are ids only; each is absent outside a request, a span or a tenant.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (decision 1: structured JSON, request-scope context added automatically; decision 3;
 *                     amendment of 2026-12-09: one correlation id); ADR 0184 (logs carry no personal data); STA-3949.
 */
import type { LogLevel } from "#contracts/enums/log-level.enum";

/** One log line. */
export interface LogRecord {
  /** The instant, ISO 8601 in UTC, read from the `Clock` port. */
  readonly time: string;

  /** The severity of the line. */
  readonly level: LogLevel;

  /** The snake_case event constant (`orders.draft_priced`). */
  readonly event: string;

  /** The event's first segment (`orders`): the module key whose level applies. */
  readonly channel: string;

  /** The caller's fields after redaction. */
  readonly fields: Readonly<Record<string, unknown>>;

  /**
   * The request's one correlation id (`x-request-id`): the same value as the error envelope's, the audit and outbox
   * rows' `correlationId` and the action pipeline's `callId`.
   */
  readonly requestId?: string;

  /** The W3C trace id of the span the line was written in. */
  readonly traceId?: string;

  /** The W3C span id of the span the line was written in. */
  readonly spanId?: string;

  /** The tenant's scope id the work ran in. */
  readonly scopeId?: string;

  /** The id of the actor the work ran as. */
  readonly actorId?: string;
}
