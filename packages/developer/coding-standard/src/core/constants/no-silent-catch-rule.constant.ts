/**
 * Stackra file contract:
 * Purpose: the `stackra/no-silent-catch` rule (ADR 0232 enforcement amendment of 2026-12-09): a caught error is never
 *          swallowed without a trace. Reported: a `catch` block with no statement (empty, or holding only comments,
 *          which oxlint's `no-empty` lets through), and a `.catch(handler)` whose handler does nothing: `() => {}`,
 *          `() => undefined`, `() => null`, `() => false`, `() => void x`, or an empty `function () {}`. The fix is
 *          to rethrow, report (`ErrorReporter`), log (`Logger`) or count (`Metrics`) it, or, when dropping it is the
 *          design, to say why in a `// stackra-allow-silent-catch: <reason>` comment.
 * Boundary: syntax only. A catch that does anything (assigns a fallback, returns a value, logs) passes: whether that
 *           is enough is the reviewer's call. The allow comment counts inside the catch or handler, or on the line just
 *           above it, and needs a reason after the colon. Tests, fixtures, tooling, tool configs and generated code are
 *           exempt (`isRuntimeSource`). In this repository the existing sites are held per member by the baseline of
 *           `stackra error-ratchet`, which `pnpm validate` runs; the oxlint preset keeps the rule off so `oxlint .`
 *           does not fail on that debt. No autofix.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (decision 8: the reporter port; enforcement amendment of 2026-12-09); ADR 0147 (the
 *                     logger); STA-3950.
 */
import { isRuntimeSource } from "../functions/is-runtime-source.function.ts";
import type { AstNode } from "#core/types/ast-node.type";
import type { Rule } from "#core/types/rule.type";
import type { RuleContext } from "#core/types/rule-context.type";

/** The allow comment, with a reason after the colon. */
const ALLOW = /stackra-allow-silent-catch:\s*\S/;

/** The page that explains the rule and the fix. */
const DOCS = "https://docs.stackra.figentra.com/adr/0232-stackra-errors-package";

/** The statements of a block, or none. */
const statementsOf = (node: AstNode | null | undefined): readonly AstNode[] =>
  Array.isArray(node?.body) ? (node.body as readonly AstNode[]) : [];

/** Whether an expression evaluates to nothing useful: `undefined`, `null`, `false` or `void x`. */
const isNothing = (node: AstNode | null | undefined): boolean =>
  (node?.type === "Identifier" && node.name === "undefined") ||
  (node?.type === "Literal" && (node.value === null || node.value === false)) ||
  (node?.type === "UnaryExpression" && node.operator === "void");

/** Whether a `.catch` handler does nothing: an empty block body, or an expression body that is nothing. */
const isSilentHandler = (node: AstNode | null | undefined): boolean => {
  if (node?.type !== "ArrowFunctionExpression" && node?.type !== "FunctionExpression") return false;
  const body = node.body as AstNode | null | undefined;
  if (body?.type === "BlockStatement") return statementsOf(body).length === 0;
  return isNothing(body);
};

/** Whether `node` is a `.catch(...)` call's callee. */
const isCatchCall = (node: AstNode | undefined): boolean =>
  node?.type === "MemberExpression" &&
  node.computed !== true &&
  node.property?.type === "Identifier" &&
  node.property.name === "catch";

/** Whether an allow comment with a reason sits inside `node` or on the line just above it. */
const isAllowed = (context: RuleContext, node: AstNode): boolean =>
  context.sourceCode
    .getAllComments()
    .some(
      (comment) =>
        ALLOW.test(comment.value) &&
        ((comment.range[0] >= node.range[0] && comment.range[1] <= node.range[1]) ||
          comment.loc.end.line === node.loc.start.line ||
          comment.loc.end.line === node.loc.start.line - 1),
    );

/** Refuses a swallowed error: an empty catch block or a do-nothing `.catch` handler. */
export const NO_SILENT_CATCH_RULE: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow an empty catch block or a do-nothing .catch handler; rethrow, report, log or count the error, or give a reason (ADR 0232).",
    },
    messages: {
      silentCatch: `This catch swallows the error: rethrow it, report it, log it or count it, or write \`// stackra-allow-silent-catch: <reason>\`. ${DOCS}`,
    },
    schema: [],
  },
  create(context) {
    if (!isRuntimeSource(context.filename)) return {};
    return {
      CatchClause(node) {
        const block = node.body as AstNode | null | undefined;
        if (statementsOf(block).length > 0 || isAllowed(context, node)) return;
        context.report({ node, messageId: "silentCatch" });
      },
      CallExpression(node) {
        if (!isCatchCall(node.callee)) return;
        const handler = node.arguments?.[0];
        if (handler === undefined || !isSilentHandler(handler) || isAllowed(context, handler))
          return;
        context.report({ node: handler, messageId: "silentCatch" });
      },
    };
  },
};
