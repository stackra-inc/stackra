/**
 * Stackra file contract:
 * Purpose: `runSpecTrace(args, io)`, `stackra spec trace <mode>` (ported from `fflow trace`):
 *            trace <dir> [--json]   the matrix: each live FR and P with its tasks and covering tests, each SC with
 *                                   its method, and the tasks done
 *            drift <dir> [--base=r] members the diff changes that Impact does not name, ticked tasks whose paths
 *                                   are gone, Done docs not touched, and contract drift
 *            ci [--base=r]          for every spec folder changed since the base: at Implementing or later, drift;
 *                                   at Done, contract drift (a spec last clarified before the document gates is
 *                                   exempt) and the trace rules (every live FR, P and AC tested, every SC with a
 *                                   method)
 *          A test covers an id with a tag anywhere in a `__tests__/*.test.*` file: `@covers sta-163:FR-001`.
 * Boundary: reads specs, tests and git only; writes nothing. A task is done by its `[x]` marker (Figentra Flow's
 *           evidence record is not part of Stackra).
 * Runtime: node
 * Governing contract: ADR 0120; ADR 0502; STA-348; STA-1945 (FR-30); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";

import { DOCUMENT_GATES_SINCE } from "#core/constants/document-gates-since.constant";
import { clarifiedBefore } from "#core/functions/clarified-before.function";
import { contractDrift } from "#core/functions/contract-drift.function";
import { historyOf } from "#core/functions/history-of.function";
import { impactOf } from "#core/functions/impact-of.function";
import { memberOf } from "#core/functions/member-of.function";
import { impactDrift } from "#core/functions/impact-drift.function";
import { statusWordOf } from "#core/functions/status-word-of.function";
import { traceMatrix } from "#core/functions/trace-matrix.function";
import { traceProblems } from "#core/functions/trace-problems.function";
import { gitOutput } from "#node/functions/git-output.function";
import { loadAgentsConfig } from "#node/functions/load-agents-config.function";
import { readIf } from "#node/functions/read-if.function";
import { testsText } from "#node/functions/tests-text.function";
import type { GateIo } from "#node/types/gate-io.type";

/** One loaded spec folder. */
type Loaded = {
  readonly folder: string;
  readonly spec: string;
  readonly plan: string;
  readonly tasks: string;
};

/** The usage line. */
const USAGE =
  "usage: stackra spec trace trace <dir> [--json] | drift <dir> [--base=ref] | ci [--base=ref]";

/** A folder's spec, plan and tasks. */
const load = (dir: string): Loaded => ({
  folder: basename(dir),
  spec: readIf(join(dir, "spec.md")),
  plan: readIf(join(dir, "plan.md")),
  tasks: readIf(join(dir, "tasks.md")),
});

/** One matrix row: the id, its tasks and its tests. */
const row = (
  r: { readonly id: string; readonly tasks: readonly string[]; readonly tested: boolean },
  via: readonly string[],
): string =>
  `${r.id.padEnd(7)} tasks: ${r.tasks.join(", ") || "—"}  tests: ${r.tested ? "yes" : via.length > 0 ? `via ${via.join(", ")}` : "no"}`;

/**
 * Runs one mode.
 *
 * @param args - the mode and its arguments.
 * @param io - the root, the environment and the output streams.
 * @returns the exit code: 0, 1 on a problem, 2 on a usage error.
 * @example
 * runSpecTrace(["ci", "--base=origin/main"], io); // 0
 */
export function runSpecTrace(args: readonly string[], io: GateIo): number {
  const [mode] = args;
  const { keys, specsDir } = loadAgentsConfig(io.root);
  const base = args.find((a) => a.startsWith("--base="))?.slice(7) ?? "origin/main";
  const dir = args.slice(1).find((a) => !a.startsWith("--"));
  const exists = (p: string): boolean => existsSync(join(io.root, p));
  const read = (p: string): string | undefined => {
    const file = join(io.root, p);
    return existsSync(file) && statSync(file).isFile() ? readFileSync(file, "utf8") : undefined;
  };
  const contracts = (s: Loaded): string[] => contractDrift(s.plan.trim() ? s.plan : s.spec, read);
  const changed = (): string[] => {
    const out = gitOutput(io.root, ["diff", "--name-only", `${base}...HEAD`]);
    if (out === null) io.out(`spec-trace: no ${base} to diff against; skipping`);
    return (out ?? "").split("\n").filter(Boolean);
  };
  if (mode === "trace" && dir) {
    const s = load(resolve(io.root, dir));
    const t = traceMatrix({ ...s, tests: testsText(io.root), keys });
    if (args.includes("--json")) {
      io.out(JSON.stringify(t, null, 2));
      return 0;
    }
    for (const fr of t.frs) io.out(row(fr, fr.via));
    for (const p of t.ps) io.out(row(p, []));
    for (const sc of t.scs) io.out(`${sc.id.padEnd(7)} verified by: ${sc.method ?? "—"}`);
    io.out(`tasks done: ${t.tasks.filter((x) => x.done).length} of ${t.tasks.length}`);
    return 0;
  }
  if (mode === "drift" && dir) {
    const s = load(resolve(io.root, dir));
    const problems = [...impactDrift({ ...s, changed: changed(), exists }), ...contracts(s)];
    for (const p of problems) io.err(`spec-trace: ${p}`);
    return problems.length > 0 ? 1 : 0;
  }
  if (mode === "ci") {
    const names = changed();
    const prefix = `${specsDir}/`;
    const folders = new Set(
      names.flatMap((n) => {
        if (!n.startsWith(prefix)) return [];
        const [folder, ...rest] = n.slice(prefix.length).split("/");
        return folder && rest.length > 0 ? [`${specsDir}/${folder}`] : [];
      }),
    );
    const specs = [...folders]
      .map((d) => join(io.root, d))
      .filter((d) => existsSync(join(d, "spec.md")))
      .map(load);
    const members = new Set(names.map(memberOf).filter((m): m is string => Boolean(m)));
    const named = new Set(
      [...members].filter((m) => specs.some((s) => impactOf(s.spec).includes(m))),
    );
    let failures = 0;
    let tests: string | undefined;
    for (const s of specs) {
      const status = statusWordOf(s.spec);
      if (status !== "implementing" && status !== "done") continue;
      const problems = impactDrift({ ...s, changed: names, exists, named });
      if (status === "done")
        problems.push(
          // a spec approved before FR-27's interface blocks was not written for this check
          ...(clarifiedBefore(historyOf(s.spec), DOCUMENT_GATES_SINCE) ? [] : contracts(s)),
          ...traceProblems(traceMatrix({ ...s, tests: (tests ??= testsText(io.root)), keys })),
        );
      for (const p of problems) io.err(`spec-trace: ${specsDir}/${s.folder}: ${p}`);
      failures += problems.length;
    }
    return failures > 0 ? 1 : 0;
  }
  io.err(USAGE);
  return 2;
}
