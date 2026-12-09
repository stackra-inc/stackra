/**
 * Stackra file contract:
 * Purpose: `sentryEnvelope(error, report)`, the body of one Sentry envelope carrying one error event: the envelope
 *          header, the item header and the event with the error's type, message and stack frames, the refusal code and
 *          the call's correlation id and tenant as tags (`code`, `correlation_id`, `scope_id`), the trace context
 *          (`contexts.trace`: the trace and span the failure happened in, so Sentry links the trace), and the
 *          environment and release.
 * Boundary: pure. It sends no request context, user, input or breadcrumbs (ADR 0184: telemetry carries no personal
 *           data); a non-Error value is reported by its type only, never its contents. The message passes
 *           `@stackra/logger`'s `redact` first, so a secret shape in it (bearer token, JWT, API key, URL credentials)
 *           is masked like in a log line (STA-1588). Frames are read from V8 and
 *           Firefox stack lines, innermost last, as Sentry expects; an unparsable stack sends no frames.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decisions 5 and 6); ADR 0147 (decision 1: secret detection); ADR 0140 (decision 1:
 *                     `correlationId`); ADR 0147 (amendment of 2026-12-09: one correlation id); the Sentry envelope
 *                     protocol.
 */
import { redact } from "@stackra/logger";

import { isRefusal } from "#core/functions/is-refusal.function";

/** What one report carries besides the error. */
interface Report {
  /** 32 lowercase hex characters. */
  readonly eventId: string;
  readonly at: Date;
  readonly dsn: string;
  readonly environment: string;
  readonly release: string;
  /** The envelope's `correlationId` the failed call answered with, sent as the `correlation_id` tag. */
  readonly correlationId?: string;
  /** The trace id of the span the failure happened in, 32 hex; sent with `spanId` as `contexts.trace`. */
  readonly traceId?: string;
  /** The span id of the span the failure happened in, 16 hex. */
  readonly spanId?: string;
  /** The tenant's scope id, sent as the `scope_id` tag. */
  readonly scopeId?: string;
}

/** A stack frame as Sentry reads it. */
interface Frame {
  readonly function?: string;
  readonly filename: string;
  readonly lineno?: number;
  readonly colno?: number;
}

/** `at fn (file:1:2)`, `at file:1:2` (V8) and `fn@file:1:2` (Firefox, Safari). */
const FRAME = /^\s*(?:at\s+(?:(.+?)\s+\()?(.+?):(\d+):(\d+)\)?|(.*?)@(.+?):(\d+):(\d+))\s*$/;

/** The frames of `stack`, outermost first (a stack lists the innermost first). */
function framesOf(stack: string | undefined): readonly Frame[] {
  const frames: Frame[] = [];
  for (const line of (stack ?? "").split("\n")) {
    const match = FRAME.exec(line);
    if (match === null) continue;
    const name = match[1] ?? match[5];
    frames.unshift({
      ...(name === undefined || name === "" ? {} : { function: name }),
      filename: match[2] ?? match[6] ?? "<unknown>",
      lineno: Number(match[3] ?? match[7]),
      colno: Number(match[4] ?? match[8]),
    });
  }
  return frames;
}

/**
 * The envelope of `error`.
 *
 * @example
 * await fetch(target.endpoint, { method: "POST", body: sentryEnvelope(error, { eventId, at, dsn, environment: "production", release: "" }) });
 */
export function sentryEnvelope(error: unknown, report: Report): string {
  const known = error instanceof Error;
  const frames = known ? framesOf(error.stack) : [];
  const tags = {
    ...(isRefusal(error) ? { code: error.code } : {}),
    ...(report.correlationId === undefined ? {} : { correlation_id: report.correlationId }),
    ...(report.scopeId === undefined ? {} : { scope_id: report.scopeId }),
  };
  const trace =
    report.traceId === undefined || report.spanId === undefined
      ? undefined
      : { trace_id: report.traceId, span_id: report.spanId };
  const event = {
    event_id: report.eventId,
    timestamp: report.at.getTime() / 1000,
    platform: "javascript",
    level: "error",
    ...(report.environment === "" ? {} : { environment: report.environment }),
    ...(report.release === "" ? {} : { release: report.release }),
    ...(Object.keys(tags).length === 0 ? {} : { tags }),
    ...(trace === undefined ? {} : { contexts: { trace } }),
    exception: {
      values: [
        {
          type: known ? error.name : typeof error,
          value: known ? (redact(error.message) as string) : `a thrown ${typeof error}`,
          ...(frames.length === 0 ? {} : { stacktrace: { frames } }),
        },
      ],
    },
  };
  return [
    JSON.stringify({ event_id: report.eventId, sent_at: report.at.toISOString(), dsn: report.dsn }),
    JSON.stringify({ type: "event" }),
    JSON.stringify(event),
  ].join("\n");
}
