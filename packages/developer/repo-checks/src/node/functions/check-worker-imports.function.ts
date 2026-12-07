/**
 * Stackra file contract:
 * Purpose: `checkWorkerImports(path, text)`, ADR 0542's Enforcement rule: a package's `src/worker/` file (its `./worker`
 *          entry) imports no `node:` module outside `WORKER_NODE_BUILTINS` (what `nodejs_compat` provides) and no
 *          `./node` entry, neither another package's (`@scope/pkg/node`) nor its own (`#node/...`), so nothing a Worker
 *          bundle cannot run reaches it through a static import, a re-export or a dynamic `import()`.
 * Boundary: pure, text only; a file outside a `src/worker/` folder, and a test or fixture inside one, gives nothing. A
 *           type-only import counts too: the rule is about the entry's dependency graph, and a type import from a
 *           `./node` entry means a type the Worker cannot honour. Comment lines are skipped. One import reviewed in
 *           `WORKER_NODE_ENTRY_EXCEPTIONS` (that file and that specifier only) is let through.
 * Runtime: node
 * Governing contract: ADR 0542 (Enforcement; decision 5); ADR 0294 (decision 15: runtime entries).
 */
import { WORKER_NODE_BUILTINS } from "#node/constants/worker-node-builtins.constant";
import { WORKER_NODE_ENTRY_EXCEPTIONS } from "#node/constants/worker-node-entry-exceptions.constant";

/** A file of a package's `./worker` entry, tests and fixtures left out. */
const WORKER_SOURCE = /\/src\/worker\/(?!.*(?:__tests__|__fixtures__)\/).+\.(?:ts|tsx|mts)$/;

/** A test file name. */
const TEST_FILE = /\.test\.tsx?$/;

/** Every module specifier of an `import … from`, `export … from`, side-effect `import "…"` or `import("…")`. */
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"']+)["']/g;

/** A `./node` entry: `@scope/pkg/node[/…]`, `pkg/node[/…]` or the package's own `#node/…`. */
const NODE_ENTRY = /^(?:@[^/]+\/[^/]+\/node(?:\/|$)|[^@#./][^/]*\/node(?:\/|$)|#node\/)/;

/**
 * The findings of one source file of a `./worker` entry.
 *
 * @param path - repository-relative, used in the findings and to decide whether the rule applies.
 * @param text - the file's contents.
 * @example
 * checkWorkerImports("packages/runtime/queue/src/worker/a.ts", 'import { readFile } from "node:fs";'); // one finding
 */
export function checkWorkerImports(path: string, text: string): string[] {
  if (!WORKER_SOURCE.test(path) || TEST_FILE.test(path)) return [];
  const findings: string[] = [];
  const lines = text.split("\n");
  for (const [index, line] of lines.entries()) {
    if (/^\s*(?:\/\/|\/\*|\*)/.test(line)) continue;
    for (const match of line.matchAll(SPECIFIER)) {
      const specifier = match[1] ?? "";
      if (specifier.startsWith("node:") && !WORKER_NODE_BUILTINS.includes(specifier))
        findings.push(
          `${path}:${index + 1}: imports ${specifier}, which a Worker cannot run; use a Web API or a module of WORKER_NODE_BUILTINS (ADR 0542)`,
        );
      else if (
        NODE_ENTRY.test(specifier) &&
        WORKER_NODE_ENTRY_EXCEPTIONS[`${path} ${specifier}`] === undefined
      )
        findings.push(
          `${path}:${index + 1}: imports the ./node entry ${specifier}; a ./worker entry imports \`.\`, ./contracts and ./worker entries only (ADR 0542)`,
        );
    }
  }
  return findings;
}
