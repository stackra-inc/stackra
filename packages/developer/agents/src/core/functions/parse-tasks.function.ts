/**
 * Stackra file contract:
 * Purpose: `parseTasks(text)`, the task lines of a tasks.md (or a small spec's `## Tasks`) with their phase heading:
 *          markers `[ ]`, `[~]`, `[-]`, `[x]` (FR-23), `T012*` optional and `T012 Checkpoint: <command>` (FR-25),
 *          `covers:`, `route:`, `role:`, `deps:`, the backticked paths and a trailing `[KEY-n]`.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; STA-1945 (FR-23, FR-25); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { stripComments } from "#core/functions/strip-comments.function";
import type { ParsedTask } from "#core/types/parsed-task.type";

/** The FR, SC, EC, AC, P and task ids in a field's value. */
const ids = (value: string | undefined): string[] =>
  value === undefined
    ? []
    : [...value.matchAll(/\b(?:FR|SC|EC|AC|P)-\d+\b|\bT\d{3}\b/g)].map((m) => m[0]);

/** A `name: value` field of a task line, up to an em dash, a key tag or the end. */
const field = (rest: string, name: string): string | undefined =>
  new RegExp(`\\b${name}:\\s*([^—\\[]*?)\\s*(?:—|\\[[A-Za-z][A-Za-z0-9]*-\\d|$)`)
    .exec(rest)?.[1]
    ?.trim();

/**
 * The tasks, in document order.
 *
 * @param text - the document holding the task lines.
 * @example
 * parseTasks("- [x] T001 a `x.ts` — covers: FR-001 — route: package")[0]?.route; // "package"
 */
export function parseTasks(text: string): ParsedTask[] {
  const tasks: ParsedTask[] = [];
  let phase = "";
  for (const [i, line] of stripComments(text).split("\n").entries()) {
    const heading = /^##\s+(.*)$/.exec(line);
    if (heading) {
      phase = (heading[1] ?? "").trim();
      continue;
    }
    const m = /^\s*[-*] \[([ xX~-])\] (~~)?(T\d{3})(\*)?(~~)?(.*)$/.exec(line);
    if (!m) continue;
    const rest = m[6] ?? "";
    const marker = (m[1] ?? " ").toLowerCase() as ParsedTask["marker"];
    const checkpoint = /^\s*Checkpoint:\s*(.*?)\s*(?:—|\[[A-Za-z][A-Za-z0-9]*-\d+\]\s*$|$)/
      .exec(rest)?.[1]
      ?.replace(/^`(.*)`$/, "$1");
    tasks.push({
      line: i + 1,
      id: m[3] ?? "",
      marker,
      done: marker === "x",
      optional: Boolean(m[4]),
      checkpoint,
      struck: Boolean(m[2] || m[5]),
      parallel: /^\s*\[P\]/.test(rest),
      covers: ids(field(rest, "covers")),
      route: field(rest, "route"),
      role: field(rest, "role"),
      deps: ids(field(rest, "deps")),
      paths:
        checkpoint === undefined ? [...rest.matchAll(/`([^`]+)`/g)].map((p) => p[1] ?? "") : [],
      key: /\[([A-Za-z][A-Za-z0-9]*-\d+)\]\s*$/.exec(rest)?.[1],
      phase,
    });
  }
  return tasks;
}
