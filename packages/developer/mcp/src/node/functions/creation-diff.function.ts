/**
 * Stackra file contract:
 * Purpose: `creationDiff(path, content)`, the unified diff of a file a generator would create: every line added
 *          against nothing (`--- /dev/null`), the form `git apply` and every diff viewer read. A generator never
 *          changes an existing file, so this is the only diff a dry run shows.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (a dry-run mode that returns the file plan and diffs).
 */

/**
 * The diff text, ending with a newline.
 *
 * @param path - the file's path from the repository root.
 * @param content - its full text, ending with a newline.
 * @example
 * creationDiff("a.txt", "x\n"); // "--- /dev/null\n+++ b/a.txt\n@@ -0,0 +1,1 @@\n+x\n"
 */
export function creationDiff(path: string, content: string): string {
  const lines = content.endsWith("\n") ? content.slice(0, -1).split("\n") : content.split("\n");
  return [
    "--- /dev/null",
    `+++ b/${path}`,
    `@@ -0,0 +1,${lines.length} @@`,
    ...lines.map((line) => `+${line}`),
    ...(content.endsWith("\n") ? [] : ["\\ No newline at end of file"]),
    "",
  ].join("\n");
}
