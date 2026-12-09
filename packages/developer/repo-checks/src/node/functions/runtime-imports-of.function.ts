/**
 * Stackra file contract:
 * Purpose: `runtimeImportsOf(path, text)`, the module specifiers a TypeScript file loads at run time: every
 *          `import … from`, side-effect `import "…"`, `export … from` and `import("…")` with a string literal, in source
 *          order and without repeats. The Workers driver closure (`workerDriverClosure`) walks these edges.
 * Boundary: pure; parses with the TypeScript 6 compiler API (no type checking, no file reads). A declaration erased at
 *           build time is left out: `import type …` and `export type … from`. An import whose named bindings are all
 *           inline `type` ones is kept, because `verbatimModuleSyntax` leaves it as a side-effect import. A computed
 *           `import(expression)` has no specifier and is not seen.
 * Runtime: node
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3921.
 */
import ts from "typescript6";

/**
 * The run-time module specifiers of one file.
 *
 * @param path - the file's path, for its script kind (`.tsx` parses JSX).
 * @param text - the file's contents.
 * @example
 * runtimeImportsOf("a.ts", 'import type { A } from "a";\nimport { b } from "b";'); // ["b"]
 */
export function runtimeImportsOf(path: string, text: string): string[] {
  const source = ts.createSourceFile(
    path,
    text,
    ts.ScriptTarget.Latest,
    false,
    path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const out = new Set<string>();
  const visit = (node: ts.Node): void => {
    if (
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      node.importClause?.isTypeOnly !== true
    )
      out.add(node.moduleSpecifier.text);
    else if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier !== undefined &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      !node.isTypeOnly
    )
      out.add(node.moduleSpecifier.text);
    else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] !== undefined &&
      ts.isStringLiteralLike(node.arguments[0])
    )
      out.add(node.arguments[0].text);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return [...out];
}
