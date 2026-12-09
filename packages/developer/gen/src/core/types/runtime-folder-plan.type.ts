/**
 * Stackra file contract:
 * Purpose: `RuntimeFolderPlan`, what the experimental runtime-folder planner hands the assembler: every file of
 *          `.stackra/runtime/` with its text, every package link of its `node_modules/`, each copied file's real
 *          source (for the path map of stack traces), and the refusals that stop the write.
 * Boundary: a type only. Paths in `files` and `links` are relative to the runtime root; `sources` maps such a path to
 *           the real file relative to the repository root. The assembler writes nothing when `errors` is not empty.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-05, the runtime-folder spike); STA-3269.
 */
import type { GenError } from "#core/types/gen-error.type";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { RuntimePackageLink } from "#core/types/runtime-package-link.type";

/** The whole runtime folder, planned. */
export interface RuntimeFolderPlan {
  /** Every file the assembler owns, relative to the runtime root, sorted by path. */
  readonly files: readonly GeneratedFile[];

  /** Every package link, sorted by path. No install runs in the runtime folder: these links are its packages. */
  readonly links: readonly RuntimePackageLink[];

  /** A copied file's runtime path and its real file relative to the repository root, for mapping stack traces. */
  readonly sources: Readonly<Record<string, string>>;

  /** The refusals; the assembler writes nothing when there is one. */
  readonly errors: readonly GenError[];
}
