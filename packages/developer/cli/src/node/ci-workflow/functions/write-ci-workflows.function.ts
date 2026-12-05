/**
 * Stackra file contract:
 * Purpose: `writeCiWorkflows(root, check)`, the CI step of `stackra gen` at a workspace root with a root runway: renders
 *          the app's CI files from `runway.yaml` (`renderCiFiles` of `@stackra/runway`: the `ci` block, its defaults
 *          when absent, nothing when `ci.eject` is true) and writes each one whose text differs; with `check` it
 *          writes nothing and reports each such file `stale`. The comparison is byte for byte: the file is rendered
 *          in its formatter's exact layout, so any difference is a hand edit or a runway change without gen.
 * Boundary: writes only the rendered paths, and never over a file that lacks the generated marker on its first line
 *           (`isGeneratedCiFile`): such a file is the app's own hand-written CI (an app created before the generator,
 *           or one that removed the marker), reported `hand-written` and left alone, so upgrading the CLI never
 *           destroys a workflow. A `ci` block that fails its schema is one `invalid` state and nothing is written.
 *           An ejected app's file is never read.
 * Runtime: node
 * Governing contract: ADR 0352 (amendment 2026-12-05: Runway renders the app's CI, `stackra gen` writes it); the CI/CD
 *                     ownership design of 2026-12-04 (STA-3278, answers 1, 2 and 7).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { isGeneratedCiFile, renderCiFiles } from "@stackra/runway";
import { parse } from "yaml";

import type { CiWorkflowState } from "#node/ci-workflow/types/ci-workflow-state.type";

/** The root runway every repository keeps at its root. */
const RUNWAY_FILE = "runway.yaml";

/**
 * Brings the CI files of `root` up to date, or with `check` reports which are stale.
 *
 * @param root - the workspace root (it holds `runway.yaml`).
 * @param check - report instead of writing.
 * @example
 * writeCiWorkflows(root, false); // [{ file: ".github/workflows/ci.yml", status: "written" }] the first time
 */
export function writeCiWorkflows(root: string, check: boolean): readonly CiWorkflowState[] {
  let files: ReturnType<typeof renderCiFiles>;
  try {
    files = renderCiFiles(
      parse(readFileSync(join(root, RUNWAY_FILE), "utf8")) as unknown,
      RUNWAY_FILE,
    );
  } catch (error) {
    // A runway that does not parse, or a `ci` block its schema refuses: say so once, write nothing.
    return [
      {
        file: RUNWAY_FILE,
        status: "invalid",
        message: error instanceof Error ? error.message : String(error),
      },
    ];
  }
  return files.map(({ path, text }) => {
    const target = join(root, path);
    const current = existsSync(target) ? readFileSync(target, "utf8") : undefined;
    if (current === text) return { file: path, status: "current" };
    // Only a file Runway wrote may be overwritten or called stale; anything else is the app's.
    if (current !== undefined && !isGeneratedCiFile(current))
      return { file: path, status: "hand-written" };
    if (check) return { file: path, status: "stale" };
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, text);
    return { file: path, status: "written" };
  });
}
