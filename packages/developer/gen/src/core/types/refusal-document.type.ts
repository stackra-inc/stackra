/**
 * Stackra file contract:
 * Purpose: `RefusalDocument`, the published refusal catalogue as one JSON document: a generated notice, the package,
 *          the docs page, the code count and every `RefusalRow` sorted by code. It is the body of `refusals.json`.
 * Boundary: a type only. It carries no package version, so a release bump never makes the committed file drift; the
 *           file ships inside the versioned tarball, which is where its version comes from.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 22); STA-3294 question 8 (the published refusal catalogue).
 */
import type { RefusalRow } from "#core/types/refusal-row.type";

/** The published refusal catalogue. */
export interface RefusalDocument {
  /** Says the file is generated and how to regenerate it. */
  readonly notice: string;

  /** The package that reports these codes: `@stackra/gen`. */
  readonly package: string;

  /** The docs page that explains every code. */
  readonly docs: string;

  /** How many codes the catalogue holds (the length of `refusals`). */
  readonly count: number;

  /** Every code, sorted by code. */
  readonly refusals: readonly RefusalRow[];
}
