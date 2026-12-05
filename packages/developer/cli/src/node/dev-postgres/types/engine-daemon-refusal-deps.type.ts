/**
 * Stackra file contract:
 * Purpose: `EngineDaemonRefusalDeps`, the machine inputs `engineDaemonRefusal` reads: where the daemon's socket is,
 *          whether it answers, which process holds it and which external Postgres settings that process holds. A test
 *          replaces each, so no socket, process or daemon of the machine is touched.
 * Boundary: types only; the function in `engine-daemon-refusal.function.ts` takes them.
 * Runtime: node
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3294 (question 10, risk R2).
 */
import type { SocketAnswer } from "#node/engine/types/socket-answer.type";

/** The machine's inputs, each defaulting to the real one. */
export type EngineDaemonRefusalDeps = {
  /** The engine daemon's socket path for this run (`engineDaemonSocket`). */
  readonly socket?: () => string | undefined;
  /** Whether a process listens on that socket (`socketAnswers`). */
  readonly answers?: (socket: string) => Promise<SocketAnswer>;
  /** The process holding that socket (`socketHolder`). */
  readonly holder?: (socket: string) => number | undefined;
  /** That process's external Postgres settings (`engineDaemonSettings`). */
  readonly settings?: (pid: number) => Readonly<Record<string, string>> | undefined;
};
