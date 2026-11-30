/**
 * Stackra file contract:
 * Purpose: `taskRoutes(yaml)`, the task types declared under `tasks:` in `.agents/routing.yaml`.
 * Boundary: pure; reads the two-space keys of the `tasks:` block, not a full YAML parse.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; STA-2941 (ported from Figentra Flow 0.11.0's `routes`).
 */

/**
 * The task type names.
 *
 * @param yaml - the routing file's text.
 * @example
 * taskRoutes("tasks:\n  package:\n    model: x\n"); // Set { "package" }
 */
export function taskRoutes(yaml: string): Set<string> {
  const block = /^tasks:\s*\n([\s\S]*?)(?=^\S|(?![\s\S]))/m.exec(yaml)?.[1] ?? "";
  return new Set([...block.matchAll(/^ {2}([a-z][a-z0-9-]*):/gm)].map((m) => m[1] ?? ""));
}
