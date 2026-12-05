/**
 * Stackra file contract:
 * Purpose: `LocalRefusal`, one code of gen's published refusal catalogue as the local MCP serves it: the code, a
 *          one-line summary, the cause, the fix, the docs anchor, the phase and the severity.
 * Boundary: a type only, shaped like `@stackra/gen`'s `RefusalRow` (one row of `refusalDocument()` and of
 *           `@stackra/gen/refusals.json`), so the server needs no compiler dependency: `@stackra/cli` passes the rows
 *           in (`ServeLocalMcpOptions.refusals`), as it passes its command tools.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: local mode); STA-3294 question 8 (the published refusal catalogue).
 */

/** One published gen refusal code. */
export type LocalRefusal = {
  /** The snake_case code a gen run prints, such as `identity_collision`. */
  readonly code: string;
  /** What the code says, in one line. */
  readonly summary: string;
  /** Why gen reports it. */
  readonly cause: string;
  /** What to change so it goes away. */
  readonly fix: string;
  /** The docs anchor that explains it. */
  readonly docs: string;
  /** The part of a gen run that reports it (`discover`, `manifest`, `check`, `migrations`, `emit`, `docs`, `host`). */
  readonly phase: string;
  /** `refusal` (blocks writing), `staged` (a warning until gen runs strict) or `warning` (never blocks). */
  readonly severity: string;
};
