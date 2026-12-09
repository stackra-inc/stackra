/**
 * Stackra file contract:
 * Purpose: the `stackra/no-raw-throw` rule (ADR 0232 decision 3): runtime source never throws a raw `Error`,
 *          `TypeError` or `RangeError` (with or without `new`), never throws a string or template literal, and never
 *          rejects with a raw one through `Promise.reject(...)`. A caller-facing failure is a `Refusal`
 *          (`OrderNotPayableError.create(...)`); a programmer error found at boot or declaration time is
 *          `BootError.create(...)` from `@stackra/errors`.
 * Boundary: syntax only: it reads `throw` statements and `Promise.reject` calls. It does not follow types, so a
 *           custom `class XError extends Error` and a rethrown `error` pass. Tests, fixtures, tooling, tool configs and
 *           generated code are exempt (`isRuntimeSource`). In this repository the existing sites are held per member by
 *           the baseline of `stackra error-ratchet` (`tools/scripts/error-ratchet.baseline.yaml`), which `pnpm
 *           validate` runs; the oxlint preset keeps the rule off so `oxlint .` does not fail on that debt. No autofix:
 *           choosing the refusal and its kind is the author's call.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (decision 3; enforcement amendment of 2026-12-09); ADR 0140 (the ten kinds); STA-3950.
 */
import { isRuntimeSource } from "../functions/is-runtime-source.function.ts";
import type { AstNode } from "#core/types/ast-node.type";
import type { Rule } from "#core/types/rule.type";

/** The raw constructors the rule refuses. */
const RAW_ERRORS: ReadonlySet<string> = new Set(["Error", "TypeError", "RangeError"]);

/** The page that explains the rule and the fix. */
const DOCS = "https://docs.stackra.figentra.com/adr/0232-stackra-errors-package";

/** The raw constructor `node` builds (`new Error(…)` or `Error(…)`), or `undefined`. */
const rawErrorOf = (node: AstNode | null | undefined): string | undefined => {
  if (node?.type !== "NewExpression" && node?.type !== "CallExpression") return undefined;
  const callee = node.callee;
  return callee?.type === "Identifier" && RAW_ERRORS.has(callee.name ?? "")
    ? callee.name
    : undefined;
};

/** Whether `node` is a string or template literal. */
const isStringLiteral = (node: AstNode | null | undefined): boolean =>
  (node?.type === "Literal" && typeof node.value === "string") || node?.type === "TemplateLiteral";

/** Whether `node` is `Promise.reject`. */
const isPromiseReject = (node: AstNode | undefined): boolean =>
  node?.type === "MemberExpression" &&
  node.computed !== true &&
  node.object?.type === "Identifier" &&
  node.object.name === "Promise" &&
  node.property?.name === "reject";

/** Refuses raw `Error`, `TypeError` and `RangeError` throws and string throws in runtime source. */
export const NO_RAW_THROW_RULE: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow throwing a raw Error, TypeError, RangeError or string in runtime source; throw a Refusal or BootError (ADR 0232).",
    },
    messages: {
      rawError: `Throw a Refusal (\`XError.create(...)\`) or, for a programmer error at boot, \`BootError.create(...)\`, not a raw {{name}}. ${DOCS}`,
      rawString: `Throw a Refusal (\`XError.create(...)\`) or \`BootError.create(...)\`, never a string. ${DOCS}`,
    },
    schema: [],
  },
  create(context) {
    if (!isRuntimeSource(context.filename)) return {};
    return {
      ThrowStatement(node) {
        const name = rawErrorOf(node.argument);
        if (name !== undefined) context.report({ node, messageId: "rawError", data: { name } });
        else if (isStringLiteral(node.argument)) context.report({ node, messageId: "rawString" });
      },
      CallExpression(node) {
        if (!isPromiseReject(node.callee)) return;
        const argument = node.arguments?.[0];
        const name = rawErrorOf(argument);
        if (name !== undefined) context.report({ node, messageId: "rawError", data: { name } });
        else if (isStringLiteral(argument)) context.report({ node, messageId: "rawString" });
      },
    };
  },
};
