/**
 * Stackra file contract:
 * Purpose: guards of `REFUSAL_CATALOGUE`, gen's one source of truth for its refusal codes (STA-3294 question 8):
 *          every entry is complete and safe to render (one-line summary, cause, fix, no MDX syntax); the runtime
 *          vendor's name never appears in prose, only inside a backticked literal the user types, and the entries
 *          whose fix is such a literal carry exactly the key or command the emit site prints; `staged` equals
 *          `STAGED_REFUSAL_CODES` and `warning` equals the codes gen emits as warnings; and gen's non-test source, read
 *          as a syntax tree (so comments never count), emits no code outside the catalogue and the catalogue holds no
 *          code the source never names.
 * Boundary: test only; reads gen's own source from disk and parses it with `typescript6`. The type `RefusalCode` is
 *           the first guard; this scan catches a code that slipped past it. An emitted code is a string literal in a
 *           `code:` property or in the `code` parameter's position of any function whose parameter is typed
 *           `RefusalCode` (every finding helper, in any file), conditional branches included.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0231 (snake_case machine codes); ADR 0294 (decision 22);
 *                     STA-340 (the staged refusals and warnings); plan item A48 (prose never names the vendor);
 *                     STA-3294 question 8.
 */
import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, it } from "@stackra/testing";
import ts from "typescript6";

import { REFUSAL_CATALOGUE } from "#core/constants/refusal-catalogue.constant";
import { STAGED_REFUSAL_CODES } from "#core/constants/staged-refusal-codes.constant";

/** gen's `src/` folder. */
const GEN_SRC = new URL("../../../", import.meta.url);

/** A snake_case machine code (ADR 0231). */
const SNAKE = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/;

/** A GenError helper parameter typed as a plain string (it must be `RefusalCode`). */
const WIDE_CODE_PARAMETER = /[(,]\s*code: string\b/;

/**
 * The entries whose fix is a literal the user types, with the literal the emit site prints: the catalogue must carry
 * it word for word, so the docs page, `refusal_explain` and the terminal agree.
 */
const PRINTED_LITERALS: Readonly<Record<string, readonly string[]>> = {
  typed_endpoint_tsconfig_path: ['`"~encore/*": ["./encore.gen/*"]`', "`stackra encore:prepare`"],
  runway_engine_block_removed: ["`providers.encore`"],
  runtime_name_collision: ["`defineService({ encore })`"],
  runtime_name_invalid: ["`defineService({ encore: { ... } })`"],
  runtime_name_unknown: ["`config.cache.driver: encore`"],
  service_endpoints_invalid: ["`encore.endpoints`"],
  endpoint_actor_unresolved: ["`encore.endpoints.actor`"],
  service_app_nested: ["`encore.app`"],
  service_app_stray: ["`encore.app`"],
  probe_service_unknown: ["delete `probes.service`"],
};

/**
 * Codes returned in a `warnings` list by construction instead of carrying `severity: "warning"` at their emit site
 * (`checkSubscriptions` returns only warnings, STA-1910).
 */
const RETURNED_AS_WARNINGS: readonly string[] = ["client_event_unsubscribed"];

/** gen's non-test TypeScript sources, as `[relative path, text]`; templates (generated text) are left out. */
const sources = (): [string, string][] =>
  readdirSync(GEN_SRC, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts"))
    .filter(
      (file) => !file.split(/[/\\]/).some((part) => part === "__tests__" || part === "templates"),
    )
    .map((file) => [file, readFileSync(new URL(file, GEN_SRC), "utf8")]);

/** The string literals `node` can evaluate to: itself, either branch of a conditional, through parentheses and `as`. */
const literalsOf = (node: ts.Node | undefined): string[] => {
  if (node === undefined) return [];
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
  if (ts.isConditionalExpression(node))
    return [...literalsOf(node.whenTrue), ...literalsOf(node.whenFalse)];
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node))
    return literalsOf(node.expression);
  return [];
};

/** Whether an object literal marks its finding `severity: "warning"`. */
const isWarning = (object: ts.ObjectLiteralExpression): boolean =>
  object.properties.some(
    (property) =>
      ts.isPropertyAssignment(property) &&
      property.name.getText() === "severity" &&
      literalsOf(property.initializer).includes("warning"),
  );

/** One emitted code: where, and whether its finding is marked `severity: "warning"`. */
type Emitted = { readonly code: string; readonly file: string; readonly warning: boolean };

/** What the source scan finds: every emitted code, and the finding helpers it resolved calls through. */
const scan = (() => {
  const files = sources().map(([file, text]) => ({
    file,
    tree: ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true),
  }));
  // Pass 1: every function with a parameter typed `RefusalCode`, by name and position: per file (local helpers share
  // names such as `refusal` and `fail` with different parameter orders), and the exported ones across files.
  const local = new Map<string, Map<string, number>>();
  const exported = new Map<string, number>();
  let current = new Map<string, number>();
  const findHelpers = (node: ts.Node): void => {
    const named =
      ts.isFunctionDeclaration(node) && node.name
        ? { name: node.name.text, parameters: node.parameters }
        : ts.isVariableDeclaration(node) &&
            ts.isIdentifier(node.name) &&
            node.initializer !== undefined &&
            (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))
          ? { name: node.name.text, parameters: node.initializer.parameters }
          : undefined;
    if (named !== undefined) {
      const index = named.parameters.findIndex(
        (parameter) => parameter.type?.getText() === "RefusalCode",
      );
      if (index >= 0) {
        current.set(named.name, index);
        if (
          ts.isFunctionDeclaration(node) &&
          node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
        )
          exported.set(named.name, index);
      }
    }
    ts.forEachChild(node, findHelpers);
  };
  for (const { file, tree } of files) {
    current = new Map();
    findHelpers(tree);
    local.set(file, current);
  }

  // Pass 2: the codes of `code:` properties and of helper calls, and whether the finding is a marked warning.
  const emitted: Emitted[] = [];
  const helperCodes = (file: string, call: ts.CallExpression): string[] => {
    if (!ts.isIdentifier(call.expression)) return [];
    const name = call.expression.text;
    const index = local.get(file)?.get(name) ?? exported.get(name);
    return index === undefined ? [] : literalsOf(call.arguments[index]);
  };
  for (const { file, tree } of files) {
    const visit = (node: ts.Node): void => {
      if (ts.isObjectLiteralExpression(node)) {
        const warning = isWarning(node);
        for (const property of node.properties) {
          if (ts.isPropertyAssignment(property) && property.name.getText() === "code")
            for (const code of literalsOf(property.initializer))
              emitted.push({ code, file, warning });
          // `{ ...refusal("x", …), severity: "warning" }`: the helper's code is this object's.
          if (ts.isSpreadAssignment(property) && ts.isCallExpression(property.expression))
            for (const code of helperCodes(file, property.expression))
              emitted.push({ code, file, warning });
        }
      }
      if (ts.isCallExpression(node) && !ts.isSpreadAssignment(node.parent))
        for (const code of helperCodes(file, node)) emitted.push({ code, file, warning: false });
      ts.forEachChild(node, visit);
    };
    visit(tree);
  }
  return { emitted: emitted.filter(({ code }) => SNAKE.test(code)), local, exported };
})();

const catalogued = new Set(Object.keys(REFUSAL_CATALOGUE));

/** `text` with every backticked span removed: what is left is prose. */
const proseOf = (text: string): string => text.replaceAll(/`[^`]*`/g, "");

describe("REFUSAL_CATALOGUE", () => {
  it("keys every entry by a snake_case code", () => {
    expect([...catalogued].filter((code) => !SNAKE.test(code))).toEqual([]);
  });

  it("gives every entry a one-line summary, a cause and a fix that render safely", () => {
    const problems = Object.entries(REFUSAL_CATALOGUE).flatMap(([code, entry]) => {
      const found: string[] = [];
      if (entry.summary.length > 100 || !entry.summary.endsWith("."))
        found.push(`${code}: the summary is one sentence of at most 100 characters`);
      for (const [field, text] of Object.entries({
        summary: entry.summary,
        cause: entry.cause,
        fix: entry.fix,
      })) {
        if (text.trim() === "") found.push(`${code}: ${field} is empty`);
        if (/[{}<>\n]/.test(proseOf(text)))
          found.push(`${code}: ${field} holds MDX syntax or a newline outside a code span`);
        if ((text.match(/`/g) ?? []).length % 2 !== 0)
          found.push(`${code}: ${field} has an unbalanced backtick`);
        // Plan item A48: prose never names the service runtime's vendor; a literal the user types may.
        if (/encore/i.test(proseOf(text)))
          found.push(`${code}: ${field} names the runtime vendor outside a backticked literal`);
      }
      return found;
    });
    expect(problems).toEqual([]);
  });

  it("carries word for word the key or command the emit site prints", () => {
    const missing = Object.entries(PRINTED_LITERALS).flatMap(([code, wanted]) => {
      const entry = REFUSAL_CATALOGUE[code as keyof typeof REFUSAL_CATALOGUE];
      const text = `${entry.cause} ${entry.fix}`;
      return wanted
        .filter((literal) => !text.includes(literal))
        .map((literal) => `${code}: ${literal}`);
    });
    expect(missing).toEqual([]);
  });

  it("marks exactly the staged refusal codes as staged", () => {
    const staged = Object.entries(REFUSAL_CATALOGUE)
      .filter(([, entry]) => entry.severity === "staged")
      .map(([code]) => code)
      .toSorted();
    expect(staged).toEqual([...STAGED_REFUSAL_CODES].toSorted());
  });

  it("marks exactly the codes gen emits as warnings as warnings", () => {
    const warned = new Set([
      ...scan.emitted.filter(({ warning }) => warning).map(({ code }) => code),
      ...RETURNED_AS_WARNINGS,
    ]);
    const marked = Object.entries(REFUSAL_CATALOGUE)
      .filter(([, entry]) => entry.severity === "warning")
      .map(([code]) => code);
    expect(marked.toSorted()).toEqual([...warned].toSorted());
  });
});

describe("refusal codes in gen's source", () => {
  it("finds the finding helpers of every file, not only the ones named refuse or fail", () => {
    // Spot checks that the scan sees helpers by their parameter type, whatever their name or file.
    expect([...scan.exported.keys()]).toEqual(
      expect.arrayContaining(["undeclaredPackages", "transitiveRefusals"]),
    );
    const localNames = new Set([...scan.local.values()].flatMap((helpers) => [...helpers.keys()]));
    expect([...localNames]).toEqual(expect.arrayContaining(["refusal", "refuse", "fail"]));
    for (const code of [
      "service_endpoints_invalid",
      "generated_dependency_missing",
      "client_dependency_missing",
      "probe_path_taken",
    ])
      expect(
        scan.emitted.some((each) => each.code === code),
        code,
      ).toBe(true);
  });

  it("finds every emitted code in the catalogue", () => {
    const unknown = scan.emitted
      .filter(({ code }) => !catalogued.has(code))
      .map(
        ({ code, file }) => `${file}: \`${code}\` is emitted but has no REFUSAL_CATALOGUE entry`,
      );
    expect(unknown, "add an entry to refusal-catalogue.constant.ts").toEqual([]);
  });

  it("types every GenError helper's code parameter as RefusalCode", () => {
    const wide = sources()
      .filter(([, text]) => text.includes("GenError") && WIDE_CODE_PARAMETER.test(text))
      .map(([file]) => file);
    expect(wide, "type the `code` parameter as RefusalCode").toEqual([]);
  });

  it("has no catalogue entry that no source string names (comments do not count)", () => {
    // The catalogue's own keys and the staged list are not emit sites, so their file literals are left out.
    const named = new Set(
      sources()
        .filter(
          ([file]) =>
            !file.endsWith("refusal-catalogue.constant.ts") &&
            !file.endsWith("staged-refusal-codes.constant.ts"),
        )
        .flatMap(([file, text]) => {
          const found: string[] = [];
          const visit = (node: ts.Node): void => {
            if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
              found.push(node.text);
            ts.forEachChild(node, visit);
          };
          visit(ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true));
          return found;
        }),
    );
    expect([...catalogued].filter((code) => !named.has(code))).toEqual([]);
  });
});
