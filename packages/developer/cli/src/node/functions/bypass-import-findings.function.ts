/**
 * Stackra file contract:
 * Purpose: `bypassImportFindings(path, text, phase)`, the no-bypass rule over one source file: one `bypass-import`
 *          finding for each runtime import, re-export, dynamic `import()` or `require()` of a module on
 *          `BYPASS_IMPORTS`, at its line, naming what to use instead. A type-only import (`import type`, `export type`)
 *          ships nothing and is not a finding. A line marked `stackra-allow-bypass: <reason>` (on the import line or the
 *          line above) is a reviewed exception and is not a finding either; the marker needs a reason.
 * Boundary: pure: reads the text it is given. Comments are blanked (keeping their line breaks) before the imports are
 *           read, so a commented-out import is not a finding; the allow marker is read from the original lines.
 * Runtime: node
 * Governing contract: ADR 0142 (vendors sit behind ports and drivers); ADR 0282 (decision 3); STA-3633 (S10).
 */
import type { Finding } from "@stackra/repo-checks/node";

import { BYPASS_IMPORTS } from "#node/constants/bypass-imports.constant";
import { toolFinding } from "#node/functions/tool-finding.function";
import type { BypassImport } from "#node/types/bypass-import.type";
import type { CheckPhase } from "#node/types/check-phase.type";

/** Every way a module is loaded: a `from` clause, a bare `import`, a dynamic `import()` and a CommonJS `require` call. */
const SPECIFIER =
  /\bfrom\s*["']([^"'\n]+)["']|\bimport\s*["']([^"'\n]+)["']|\bimport\s*\(\s*["']([^"'\n]+)["']\s*\)|\brequire\s*\(\s*["']([^"'\n]+)["']\s*\)/g;

/** The reviewed exception marker, with its reason. */
const ALLOW = /stackra-allow-bypass:\s*\S/;

/** A block comment, or a line comment not preceded by `:` (so `https://` in a string survives). */
const COMMENT = /\/\*[\s\S]*?\*\/|(^|[^:"'\\])\/\/[^\n]*/g;

/** The `import` or `export` keyword that opens the statement a `from` belongs to, with what follows it. */
const STATEMENT = /\b(?:import|export)\s+(type\b)?/g;

/** `text` with every comment replaced by spaces, keeping line breaks, so offsets and line numbers stay put. */
function blankComments(text: string): string {
  return text.replaceAll(COMMENT, (match: string, lead: string | undefined) => {
    const prefix = lead ?? "";
    return prefix + match.slice(prefix.length).replaceAll(/[^\n]/g, " ");
  });
}

/** The `BYPASS_IMPORTS` entry `specifier` matches, if any. */
function bypassOf(specifier: string): BypassImport | undefined {
  return BYPASS_IMPORTS.find(({ module }) =>
    module.endsWith("/")
      ? specifier.startsWith(module)
      : specifier === module || specifier.startsWith(`${module}/`),
  );
}

/** Whether the `from` at `index` closes a type-only statement (`import type …`, `export type …`). */
function isTypeOnly(code: string, index: number): boolean {
  // The statement a `from` closes is the last `import` or `export` keyword before it.
  const opener = [...code.slice(0, index).matchAll(STATEMENT)].at(-1);
  return opener?.[1] !== undefined;
}

/**
 * The bypass findings of one file.
 *
 * @param path - the file, repository-relative.
 * @param text - its contents.
 * @param phase - the phase the findings belong to.
 * @example
 * bypassImportFindings("services/orders/src/app.ts", 'import { Hono } from "hono";', BYPASS_PHASE);
 * // [{ rule: "bypass-import", path: "services/orders/src/app.ts", line: 1, message: "imports hono directly; …" }]
 */
export function bypassImportFindings(
  path: string,
  text: string,
  phase: Pick<CheckPhase, "name" | "tool" | "adr">,
): Finding[] {
  const lines = text.split("\n");
  const code = blankComments(text);
  const findings: Finding[] = [];
  SPECIFIER.lastIndex = 0;
  for (let match = SPECIFIER.exec(code); match !== null; match = SPECIFIER.exec(code)) {
    const [, from, bare, dynamic, required] = match;
    const specifier = from ?? bare ?? dynamic ?? required ?? "";
    const bypass = bypassOf(specifier);
    if (bypass === undefined) continue;
    if (from !== undefined && isTypeOnly(code, match.index)) continue;
    const line = code.slice(0, match.index).split("\n").length;
    const marked = [lines[line - 1], lines[line - 2]].some(
      (candidate) => candidate !== undefined && ALLOW.test(candidate),
    );
    if (marked) continue;
    findings.push(
      toolFinding(phase, {
        rule: "bypass-import",
        path,
        line,
        message:
          `imports ${specifier} directly; app code uses ${bypass.use} instead (ADR 0142), or marks a reviewed ` +
          "exception with `// stackra-allow-bypass: <reason>` on the line above",
      }),
    );
  }
  return findings;
}
