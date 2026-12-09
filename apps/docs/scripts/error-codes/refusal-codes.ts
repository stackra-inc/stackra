/**
 * Stackra file contract:
 * Purpose: `refusalCodes(packagesDir)`, the runtime refusal codes the framework can answer with: every class under
 *          `packages/<category>/<name>/src` that extends `Refusal({ kind })`, by the code `refusalCode` derives from
 *          its name (`PaymentUnknownError` is `payment_unknown`), with the kind it declared and the files that declare
 *          it. These are the rows of the page's Runtime section.
 * Boundary: reads the source through `sourceFiles`, one package's `src/` at a time; tests are skipped there. A class
 *           whose `Refusal({...})` call has no `ErrorKind.<Kind>` literal is kept with the kind `unknown`, so a
 *           refusal is never dropped for an unusual spelling.
 * Runtime: node
 * Governing contract: ADR 0232 (enforcement amendment of 2026-12-09); ADR 0140 (the envelope and kinds); ADR 0294
 *                     (decision 20: the code is derived from the class name); STA-3950.
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { refusalCode } from "@stackra/errors";
import ts from "typescript6";

import type { RefusalCode } from "#scripts/error-codes/refusal-code";
import { sourceFiles } from "#scripts/error-codes/source-files";

/** The `ErrorKind.<Kind>` of a `Refusal({ kind: ErrorKind.X })` heritage call, or `unknown`. */
function kindOf(call: ts.CallExpression): string {
  const options = call.arguments[0];
  if (options === undefined || !ts.isObjectLiteralExpression(options)) return "unknown";
  for (const property of options.properties)
    if (
      ts.isPropertyAssignment(property) &&
      ts.isIdentifier(property.name) &&
      property.name.text === "kind" &&
      ts.isPropertyAccessExpression(property.initializer)
    )
      return property.initializer.name.text;
  return "unknown";
}

/**
 * Every runtime refusal under `packagesDir`.
 *
 * @param packagesDir - the repository's `packages/` folder.
 * @returns code to its class, kind and files, sorted by code.
 * @example
 * refusalCodes(join(root, "packages")).get("payment_unknown")?.kind; // "Unavailable"
 */
export function refusalCodes(packagesDir: string): ReadonlyMap<string, RefusalCode> {
  const codes = new Map<string, RefusalCode>();
  for (const category of readdirSync(packagesDir, { withFileTypes: true })) {
    if (!category.isDirectory()) continue;
    for (const member of readdirSync(join(packagesDir, category.name), { withFileTypes: true })) {
      const src = join(packagesDir, category.name, member.name, "src");
      if (!member.isDirectory() || !existsSync(src)) continue;
      for (const { path, file } of sourceFiles(src))
        for (const statement of file.statements) {
          if (!ts.isClassDeclaration(statement) || statement.name === undefined) continue;
          const call = statement.heritageClauses
            ?.flatMap((clause) => clause.types)
            .map((type) => type.expression)
            .find(
              (expression): expression is ts.CallExpression =>
                ts.isCallExpression(expression) &&
                ts.isIdentifier(expression.expression) &&
                expression.expression.text === "Refusal",
            );
          if (call === undefined) continue;
          const className = statement.name.text;
          const code = refusalCode(className);
          const where = `${category.name}/${member.name}/src/${path}`;
          const known = codes.get(code);
          codes.set(code, {
            className,
            kind: known?.kind ?? kindOf(call),
            files: [...(known?.files ?? []), where],
          });
        }
    }
  }
  return new Map([...codes].toSorted(([a], [b]) => (a < b ? -1 : 1)));
}
