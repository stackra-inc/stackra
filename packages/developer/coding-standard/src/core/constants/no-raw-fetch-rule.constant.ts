/**
 * Stackra file contract:
 * Purpose: the `stackra/no-raw-fetch` rule: a call of the platform's global `fetch` (`fetch(url)`,
 *          `globalThis.fetch(url)`, `window.fetch` or `self.fetch`), or the global `fetch` handed on as a value
 *          (`fetcher = fetch`, `options.fetch ?? fetch`, `const send = globalThis.fetch`), is reported: an outbound
 *          call goes through `outboundFetch` from @stackra/transport, which gives it a timeout from the package's
 *          configuration, the caller's cancellation, safe retries and a catalogued error.
 * Boundary: reads call and member expressions and the value positions of a bare `fetch` identifier. A file that
 *           binds its own `fetch` (a parameter, a variable, an import, a destructured option) is a local function,
 *           so its bare `fetch` is not checked there; `globalThis.fetch` is checked everywhere. A method named
 *           `fetch` (`env.ASSETS.fetch(request)`, `this.fetch(...)`, a Worker's `async fetch(request)`) is not the
 *           global and is never reported. `typeof fetch` in a type is not a call. Exempt by path: the one function
 *           allowed to call the platform (`outbound-fetch.function.ts`, and `create-transport.function.ts`, whose
 *           terminal it wraps), tests and their doubles (`__tests__/`, `*.test.*`, `*.spec.*`, `e2e/`, `fixtures/`,
 *           `*.fake.ts`), generated code and tooling (`tools/`, `scripts/`, `.agents/`, `.github/`). Where it runs
 *           at all is the oxlint preset's choice: packages only. No autofix: the timeout's config field is the
 *           author's.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (amendment 2026-12-09, Enforcement, STA-3923).
 */
import type { AstNode } from "#core/types/ast-node.type";
import type { Rule } from "#core/types/rule.type";

/** The paths where the platform's fetch may be called (ADR 0260 amendment 2026-12-09, Enforcement). */
const EXEMPT = [
  /(?:^|[\\/])transport[\\/]src[\\/]core[\\/]functions[\\/](?:outbound-fetch|create-transport)\.function\.ts$/,
  /(?:^|[\\/])(?:__tests__|e2e|fixtures|__fixtures__)[\\/]/,
  /\.(?:test|spec|test-d)\.[cm]?[jt]sx?$/,
  /\.fake\.[cm]?[jt]sx?$/,
  /(?:^|[\\/])\.stackra[\\/]/,
  /\.generated\./,
  /(?:^|[\\/])generated[\\/]/,
  /(?:^|[\\/])(?:tools|scripts|\.agents|\.github)[\\/]/,
];

/** The names the global object goes by. */
const GLOBAL_OBJECTS = new Set(["globalThis", "window", "self"]);

/** The parent node types where a bare `fetch` identifier is the global used as a value. */
const VALUE_PARENTS = new Set([
  "CallExpression",
  "NewExpression",
  "AssignmentPattern",
  "AssignmentExpression",
  "LogicalExpression",
  "ConditionalExpression",
  "VariableDeclarator",
  "Property",
  "ReturnStatement",
  "ArrowFunctionExpression",
  "ArrayExpression",
  "SpreadElement",
  "AwaitExpression",
  "TSAsExpression",
  "TSSatisfiesExpression",
  "ParenthesizedExpression",
]);

/** Whether `node` is `globalThis.fetch`, `window.fetch` or `self.fetch` (dotted, or `["fetch"]`). */
const isGlobalFetchMember = (node: AstNode): boolean =>
  node.type === "MemberExpression" &&
  node.object?.type === "Identifier" &&
  GLOBAL_OBJECTS.has(node.object.name ?? "") &&
  ((node.computed !== true && node.property?.name === "fetch") ||
    (node.computed === true &&
      node.property?.type === "Literal" &&
      node.property.value === "fetch"));

/** Whether the bare identifier `node` sits where its value is read (a call, an argument, a default, an operand). */
const isValuePosition = (node: AstNode): boolean => {
  const parent = node.parent;
  if (parent === null || parent === undefined || !VALUE_PARENTS.has(parent.type)) return false;
  if (parent.type === "AssignmentPattern" || parent.type === "AssignmentExpression")
    return parent.right === node;
  if (parent.type === "VariableDeclarator") return parent.init === node;
  // `{ fetch }` and `{ send: fetch }` read the global; the key of `{ fetch: x }` does not.
  if (parent.type === "Property") return parent.value === node;
  return true;
};

/** Whether `target` is the identifier `fetch`. */
const isFetchName = (target: AstNode | null | undefined): boolean =>
  target?.type === "Identifier" && target.name === "fetch";

/** Whether `target` binds `fetch`, directly or with a default (`fetch = x`). */
const bindsName = (target: AstNode | null | undefined): boolean =>
  isFetchName(target) || (target?.type === "AssignmentPattern" && isFetchName(target.left));

/** The node types whose `id` is a declared name. */
const DECLARATIONS = new Set(["VariableDeclarator", "ClassDeclaration", "FunctionDeclaration"]);

/** The node types whose `params` are declared names. */
const FUNCTIONS = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);

/** The import specifier types, whose `local` is a declared name. */
const IMPORTS = new Set(["ImportSpecifier", "ImportDefaultSpecifier", "ImportNamespaceSpecifier"]);

/** Whether a declaration-like node binds the name `fetch` in this file. */
const bindsFetch = (node: AstNode): boolean => {
  if (DECLARATIONS.has(node.type) && isFetchName(node.id)) return true;
  if (FUNCTIONS.has(node.type) && (node.params ?? []).some(bindsName)) return true;
  if (IMPORTS.has(node.type)) return isFetchName(node.local);
  // A destructured option: `const { fetch } = options`, `({ fetch = x }) => ...`.
  return (
    node.type === "Property" &&
    node.parent?.type === "ObjectPattern" &&
    bindsName(node.value as AstNode | undefined)
  );
};

/** Walks every node under `root`, children before the next sibling, skipping the `parent` back-links. */
const walk = (root: AstNode, visit: (node: AstNode) => boolean): boolean => {
  if (visit(root)) return true;
  for (const [key, value] of Object.entries(root)) {
    if (key === "parent" || value === null || typeof value !== "object") continue;
    const children = Array.isArray(value) ? value : [value];
    for (const child of children)
      if (
        child !== null &&
        typeof child === "object" &&
        typeof (child as AstNode).type === "string" &&
        walk(child as AstNode, visit)
      )
        return true;
  }
  return false;
};

/** Refuses the platform's global fetch outside `outboundFetch` (ADR 0260 amendment 2026-12-09). */
export const NO_RAW_FETCH_RULE: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow the global fetch outside outboundFetch from @stackra/transport, so every outbound call has a timeout (ADR 0260 amendment 2026-12-09).",
    },
    messages: {
      rawFetch:
        "Call {{what}} through `outboundFetch` from @stackra/transport with a timeout from this package's configuration (ADR 0260 amendment 2026-12-09, STA-3923).",
    },
    schema: [],
  },
  create(context) {
    if (EXEMPT.some((pattern) => pattern.test(context.filename))) return {};
    // Whether the file binds a `fetch` of its own; found once, on the program, before any identifier is visited.
    let localFetch = false;
    // A shorthand `{ fetch }` may hand the same identifier over as key and value; one report per source position.
    const reported = new Set<number>();
    const report = (node: AstNode, what: string): void => {
      if (reported.has(node.range[0])) return;
      reported.add(node.range[0]);
      context.report({ node, messageId: "rawFetch", data: { what } });
    };
    return {
      Program(program) {
        localFetch = walk(program, bindsFetch);
      },
      MemberExpression(node) {
        if (!isGlobalFetchMember(node)) return;
        // `typeof globalThis.fetch` names a type; `globalThis.fetch = wrapped` replaces it (reported where it is read).
        if (node.parent?.type === "TSTypeQuery") return;
        if (node.parent?.type === "AssignmentExpression" && node.parent.left === node) return;
        report(node, `${node.object?.name ?? "globalThis"}.fetch`);
      },
      Identifier(node) {
        if (localFetch || node.name !== "fetch" || !isValuePosition(node)) return;
        report(node, "fetch");
      },
    };
  },
};
