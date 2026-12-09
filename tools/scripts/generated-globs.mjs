#!/usr/bin/env node
/**
 * Stackra file contract:
 * Purpose: print the git pathspecs of gen's output from `GENERATED_GLOBS` (`@stackra/gen`, STA-3925), one per line,
 *   so a shell step reads the one list instead of a hand-copied array. `--drift` prints only the paths the Quality
 *   Gate's "Committed manifests match gen" step compares with a fresh gen; `--committed` only the committed ones; no
 *   flag prints them all. `.github/workflows/ci.yml` runs it as `mapfile -t paths < <(node … --drift)`.
 * Boundary: reads the constant's source file directly (Node strips its types; it has no import), so it needs no build
 *   or install. Prints nothing else; an unknown flag exits 2.
 * Runtime: node (>= 24, type stripping on by default)
 * Governing contract: STA-3925 (one source of the generated paths); STA-2036 and STA-2788 (the drift step).
 */
import { GENERATED_GLOBS } from "../../packages/developer/gen/src/core/constants/generated-globs.constant.ts";

/** The filters a flag selects; no flag keeps every entry. */
const FILTERS = {
  "--drift": (entry) => entry.drift,
  "--committed": (entry) => entry.committed,
};

const flags = process.argv.slice(2);
const unknown = flags.find((flag) => !(flag in FILTERS));
if (unknown !== undefined) {
  process.stderr.write(`generated-globs: unknown flag ${unknown} (use --drift or --committed)\n`);
  process.exit(2);
}
const selected = GENERATED_GLOBS.filter((entry) => flags.every((flag) => FILTERS[flag](entry)));
process.stdout.write(selected.map((entry) => `${entry.pathspec}\n`).join(""));
