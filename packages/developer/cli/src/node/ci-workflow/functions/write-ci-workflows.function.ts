/**
 * Stackra file contract:
 * Purpose: `writeCiWorkflows(root, check)`, the CI step of `stackra gen` at a workspace root with a root runway: renders
 *          the app's CI files from `runway.yaml` (`renderCiFiles` of `@stackra/runway`: the `ci` block, its defaults
 *          when absent, nothing when `ci.eject` is true) and writes each one whose text differs; with `check` it
 *          writes nothing and reports each such file `stale`. The comparison is byte for byte: the file is rendered
 *          in its formatter's exact layout, so any difference is a hand edit or a runway change without gen.
 *          The states, for a rendered path:
 *          - the file matches: `current`;
 *          - the file has no generated marker on its first line (`isGeneratedCiFile`): it is never overwritten. If it
 *            still defines the `Quality Gate` job (`holdsQualityGate`) it is `hand-written-gate`, which fails the
 *            checks: deleting the marker must not take a weakened gate out of the drift check (the opt-out is
 *            `ci.eject`, a reviewed runway change). Otherwise it is `hand-written`, a warning;
 *          - the file is missing but another workflow in `.github/workflows` defines the `Quality Gate` job: the app
 *            keeps its gate there, so nothing is written and nothing fails (`gate-elsewhere`, a warning naming that
 *            file), instead of a second gate the ruleset might match twice;
 *          - otherwise `stale` under `check`, else `written`.
 *          A `ci` block that fails its schema, or whose `allowSkip` names a phase `stackra check` does not have (every
 *          CI run would stop with a usage error), is one `invalid` state and nothing is written.
 * Boundary: writes only the rendered paths. Reads `.github/workflows/*.yml` and `*.yaml` only when a rendered file is
 *           missing. An ejected app's files are never read.
 * Runtime: node
 * Governing contract: ADR 0352 (amendment 2026-12-05: Runway renders the app's CI, `stackra gen` writes it); the CI/CD
 *                     ownership design of 2026-12-04 (STA-3278, answers 1, 2 and 7); its review (M1, M3, L4).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { ciPlanOf, holdsQualityGate, isGeneratedCiFile, renderCiFiles } from "@stackra/runway";
import { parse } from "yaml";

import type { CiWorkflowState } from "#node/ci-workflow/types/ci-workflow-state.type";
import { CHECK_PHASE_NAMES } from "#node/constants/check-phase-names.constant";

/** The root runway every repository keeps at its root. */
const RUNWAY_FILE = "runway.yaml";

/** Where GitHub reads workflows. */
const WORKFLOWS = ".github/workflows";

/** The workflow files under `.github/workflows` other than `except` that define a `Quality Gate` job. */
function gatesElsewhere(root: string, except: string): string[] {
  const folder = join(root, WORKFLOWS);
  if (!existsSync(folder)) return [];
  return (
    readdirSync(folder)
      .filter((name) => /\.ya?ml$/.test(name))
      .map((name) => `${WORKFLOWS}/${name}`)
      .filter((path) => path !== except)
      .filter((path) => holdsQualityGate(readFileSync(join(root, path), "utf8")))
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here; toSorted is ES2023 and the base lib is ES2022
      .sort()
  );
}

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
    const document = parse(readFileSync(join(root, RUNWAY_FILE), "utf8")) as unknown;
    const unknown = (ciPlanOf(document, RUNWAY_FILE)?.allowSkip ?? []).filter(
      (phase) => !CHECK_PHASE_NAMES.includes(phase),
    );
    if (unknown.length > 0)
      throw new Error(
        `${RUNWAY_FILE} is invalid: ci.allowSkip: no such stackra check phase: ${unknown.join(", ")} (expected ${CHECK_PHASE_NAMES.join(", ")})`,
      );
    files = renderCiFiles(document, RUNWAY_FILE);
  } catch (error) {
    // A runway that does not parse, or a `ci` block its schema or the phase list refuses: say so once, write nothing.
    return [
      {
        file: RUNWAY_FILE,
        status: "invalid",
        message: error instanceof Error ? error.message : String(error),
      },
    ];
  }
  return files.map(({ path, text }): CiWorkflowState => {
    const target = join(root, path);
    const current = existsSync(target) ? readFileSync(target, "utf8") : undefined;
    if (current === text) return { file: path, status: "current" };
    // Only a file Runway wrote may be overwritten or called stale; anything else is the app's, but a hand-written file
    // that still is the required gate keeps failing until the app ejects or adopts the generated one.
    if (current !== undefined && !isGeneratedCiFile(current))
      return {
        file: path,
        status: holdsQualityGate(current) ? "hand-written-gate" : "hand-written",
      };
    if (current === undefined) {
      const elsewhere = gatesElsewhere(root, path);
      if (elsewhere.length > 0)
        return { file: path, status: "gate-elsewhere", message: elsewhere.join(", ") };
    }
    if (check) return { file: path, status: "stale" };
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, text);
    return { file: path, status: "written" };
  });
}
