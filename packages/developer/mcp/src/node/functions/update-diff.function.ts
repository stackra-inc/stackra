/**
 * Stackra file contract:
 * Purpose: `updateDiff(path, before, after)`, the unified diff of a file a generator would update: one hunk from the
 *          first changed line to the last, with up to three lines of context on each side, the form `git apply` reads.
 * Boundary: pure. Equal texts give a diff with no hunk.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (a dry run shows every change as a diff; review H1).
 */

/** Lines of context around the change. */
const CONTEXT = 3;

/** The lines of `text`, its final newline not counted as an empty last line. */
const lines = (text: string): string[] =>
  (text.endsWith("\n") ? text.slice(0, -1) : text).split("\n");

/**
 * Builds the diff text, ending with a newline.
 *
 * @param path - the file's path from the repository root.
 * @param before - its current text.
 * @param after - its new text.
 * @example
 * updateDiff("p.json", "a\nb\n", "a\nc\n"); // "--- a/p.json\n+++ b/p.json\n@@ -1,2 +1,2 @@\n a\n-b\n+c\n"
 */
export function updateDiff(path: string, before: string, after: string): string {
  const old = lines(before);
  const next = lines(after);
  const header = [`--- a/${path}`, `+++ b/${path}`];
  if (before === after) return `${header.join("\n")}\n`;
  let head = 0;
  while (head < old.length && head < next.length && old[head] === next[head]) head += 1;
  let tail = 0;
  while (
    tail < old.length - head &&
    tail < next.length - head &&
    old[old.length - 1 - tail] === next[next.length - 1 - tail]
  )
    tail += 1;
  const start = Math.max(0, head - CONTEXT);
  const endOld = Math.min(old.length, old.length - tail + CONTEXT);
  const endNew = Math.min(next.length, next.length - tail + CONTEXT);
  const removed = old.slice(head, old.length - tail);
  const added = next.slice(head, next.length - tail);
  const trailing = old.slice(old.length - tail, endOld);
  return [
    ...header,
    `@@ -${start + 1},${endOld - start} +${start + 1},${endNew - start} @@`,
    ...old.slice(start, head).map((line) => ` ${line}`),
    ...removed.map((line) => `-${line}`),
    ...added.map((line) => `+${line}`),
    ...trailing.map((line) => ` ${line}`),
    "",
  ].join("\n");
}
