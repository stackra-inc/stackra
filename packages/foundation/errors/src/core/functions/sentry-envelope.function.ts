/**
 * Stackra file contract:
 * Purpose: `sentryEnvelope(error, report)`, the body of one Sentry envelope carrying one error event: the envelope
 *          header, the item header and the event with the error's type, message and stack frames, the refusal code and
 *          the call's correlation id and tenant as tags (`code`, `correlation_id`, `scope_id`), the trace context
 *          (`contexts.trace`: the trace and span the failure happened in, so Sentry links the trace), and the
 *          environment and release. The error's `cause` chain (up to five errors) is sent as chained exception values,
 *          so the root cause is in the issue; a refusal's code (or an error's string `code`) is its `fingerprint`.
 * Boundary: pure. It sends no request context, user, input or breadcrumbs (ADR 0184: telemetry carries no personal
 *           data); a non-Error value is reported by its type only, never its contents. The message passes
 *           `@stackra/logger`'s `redact` first, so a secret shape in it (bearer token, JWT, API key, URL credentials)
 *           is masked like in a log line (STA-1588). Frames are read from V8 and
 *           Firefox stack lines, innermost last, as Sentry expects; an unparsable stack sends no frames.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decisions 5 and 6); ADR 0147 (decision 1: secret detection); ADR 0140 (decision 1:
 *                     `correlationId`); ADR 0147 (amendment of 2026-12-09: one correlation id); the Sentry envelope
 *                     protocol; ADR 0232 (amendment of 2026-12-09: cause chain and fingerprint).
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

/** How many errors of a cause chain one event carries: the reported error and its causes, innermost last. */
const MAX_CHAIN = 5;

/** One exception value as Sentry reads it. */
interface ExceptionValue {
  readonly type: string;
  readonly value: string;
  readonly stacktrace?: { readonly frames: readonly Frame[] };
  readonly mechanism?: {
    readonly type: string;
    readonly source?: string;
    readonly exception_id: number;
    readonly parent_id?: number;
  };
}

/** The exception value of `error`: an `Error`'s name, redacted message and frames; else only its type. */
function valueOf(error: unknown): Omit<ExceptionValue, "mechanism"> {
  if (!(error instanceof Error)) return { type: typeof error, value: `a thrown ${typeof error}` };
  const frames = framesOf(error.stack);
  return {
    type: error.name,
    value: redact(error.message) as string,
    ...(frames.length === 0 ? {} : { stacktrace: { frames } }),
  };
}

/**
 * The reported error and its `cause` chain as Sentry's exception values: the outermost cause first and the reported
 * error last (Sentry's order), each linked to the one that wraps it (`mechanism.parent_id`). Cycle-safe and capped.
 */
function chainOf(error: unknown): readonly ExceptionValue[] {
  const chain: unknown[] = [];
  const seen = new Set<unknown>();
  let current: unknown = error;
  while (
    current !== undefined &&
    current !== null &&
    !seen.has(current) &&
    chain.length < MAX_CHAIN
  ) {
    seen.add(current);
    chain.push(current);
    current = current instanceof Error ? current.cause : undefined;
  }
  if (chain.length === 1) return [valueOf(error)];
  // exception_id 0 is the reported error, 1 its cause, and so on; Sentry lists the reported error last.
  return chain
    .map((link, index) => ({
      ...valueOf(link),
      mechanism: {
        type: index === 0 ? "generic" : "chained",
        ...(index === 0 ? {} : { source: "cause", parent_id: index - 1 }),
        exception_id: index,
      },
    }))
    .toReversed();
}

/**
 * The fingerprint of `error`: a refusal groups by its code alone (one issue per code, whatever the message); an error
 * with a string `code` (a driver's or Node's `ECONNREFUSED`) splits Sentry's default grouping by it; else none.
 */
function fingerprintOf(error: unknown): readonly string[] | undefined {
  if (isRefusal(error)) return [error.code];
  const code = error instanceof Error ? (error as { readonly code?: unknown }).code : undefined;
  return typeof code === "string" && code !== "" ? ["{{ default }}", code] : undefined;
}

/**
 * The envelope of `error`.
 *
 * @example
 * await fetch(target.endpoint, { method: "POST", body: sentryEnvelope(error, { eventId, at, dsn, environment: "production", release: "" }) });
 */
export function sentryEnvelope(error: unknown, report: Report): string {
  const tags = {
    ...(isRefusal(error) ? { code: error.code } : {}),
    ...(report.correlationId === undefined ? {} : { correlation_id: report.correlationId }),
    ...(report.scopeId === undefined ? {} : { scope_id: report.scopeId }),
  };
  const trace =
    report.traceId === undefined || report.spanId === undefined
      ? undefined
      : { trace_id: report.traceId, span_id: report.spanId };
  const fingerprint = fingerprintOf(error);
  const event = {
    event_id: report.eventId,
    timestamp: report.at.getTime() / 1000,
    platform: "javascript",
    level: "error",
    ...(report.environment === "" ? {} : { environment: report.environment }),
    ...(report.release === "" ? {} : { release: report.release }),
    ...(Object.keys(tags).length === 0 ? {} : { tags }),
    ...(fingerprint === undefined ? {} : { fingerprint }),
    ...(trace === undefined ? {} : { contexts: { trace } }),
    exception: { values: chainOf(error) },
  };
  return [
    JSON.stringify({ event_id: report.eventId, sent_at: report.at.toISOString(), dsn: report.dsn }),
    JSON.stringify({ type: "event" }),
    JSON.stringify(event),
  ].join("\n");
}
