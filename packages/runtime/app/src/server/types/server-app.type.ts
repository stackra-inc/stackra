/**
 * Stackra file contract:
 * Purpose: `ServerApp`, what `createApp` from `@stackra/app/server` resolves to and the generated Encore app imports:
 *          the member key, readiness, the health probe, drain, close, the handlers and the error reporter the adapters
 *          report an unexpected error to.
 * Boundary: a type only. Whether the member runs alone, in a group or in a monolith is root runway topology, never a
 *           field here (ADR 0295 decision 9).
 * Runtime: node
 * Governing contract: ADR 0295 (decisions 7 to 9); ADR 0143 (decision 3: draining timeouts); ADR 0232 (decision 8:
 *                     report what was not handled, once).
 */
import type { ErrorReporter } from "@stackra/errors/contracts";

import type { ProbeAnswer } from "#server/types/probe-answer.type";
import type { ServerHandlers } from "#server/types/server-handlers.type";

/** A running server member. */
export interface ServerApp {
  /** The member key (`commerce`). */
  readonly key: string;

  /**
   * Whether this process hosts the member (`STACKRA_HOSTED_SERVICES`, STA-3273): false for a member whose module code
   * is bundled into the process but which another process hosts, whose app boots nothing. Absent means hosted.
   */
  readonly hosted?: boolean;

  /** True from boot until a drain starts: the readiness probe. */
  ready: () => boolean;

  /**
   * Refuses new calls and resolves once every call in flight has settled, or at the deadline
   * (`HttpConfig.drainTimeoutSeconds`), reporting the calls still running as one `DrainTimeoutError`; idempotent.
   */
  drain: () => Promise<void>;

  /** Drains, aborts the boot's shutdown signal, then shuts the container down (each instance's `onApplicationShutdown`, last built first); idempotent. */
  close: () => Promise<void>;

  /** Answers `GET /healthz` and `GET /readyz`; `undefined` for any other route. */
  probe: (method: string, path: string) => Promise<ProbeAnswer | undefined>;

  /** What the generated adapters call. */
  readonly handlers: ServerHandlers;

  /**
   * The bound `ErrorReporter` (Sentry in production), or the console reporter when the wiring binds none: where the
   * generated adapter's `answerFailure` reports a call's unexpected error.
   */
  readonly reporter: ErrorReporter;
}
