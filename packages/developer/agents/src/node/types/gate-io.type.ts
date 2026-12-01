/**
 * Stackra file contract:
 * Purpose: `GateIo`, where `runSpecGate` and `runSpecTrace` run and report: the repository root, the environment
 *          (`STACKRA_BRANCH`, `SPEC_GATE_REQUIRE_READY`) and the two output streams, one line per call.
 * Boundary: type only; the CLI command builds it from its own IO, tests from arrays.
 * Runtime: node
 * Governing contract: ADR 0502; STA-2941.
 */

/** The runner's surroundings. */
export type GateIo = {
  /** The repository's root. */
  readonly root: string;

  /** The environment variables the gate reads. */
  readonly env: Readonly<Record<string, string | undefined>>;

  /** A result line. */
  readonly out: (line: string) => void;

  /** A problem or warning line. */
  readonly err: (line: string) => void;
};
