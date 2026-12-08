/**
 * Stackra file contract:
 * Purpose: the `stackra/no-event-target-after-await` rule: inside an async React event handler, a read of
 *          `event.currentTarget`, `event.target` or `event.form` that comes after the handler's first `await` is
 *          reported. React clears `currentTarget` once the handler yields, so `new FormData(event.currentTarget)`
 *          after an `await` reads `null` and throws (Tanel's production sign-in broke this way, Tanel #161).
 * Boundary: a function counts as a React event handler when it is `async`, its first parameter is a plain identifier,
 *           and one of these holds: it is the value of a JSX `on*` attribute (`onSubmit={async (event) => ...}`); the
 *           parameter's type names an event (`FormEvent`, `React.MouseEvent<...>`, anything ending in `Event`); or the
 *           function is named `handle*` or `on*` (a declaration, a variable, a property or a `useCallback` result) and
 *           the parameter is called `event`, `e`, `evt` or `ev`. Order is source order, not control flow: a read in
 *           the argument of the first `await` comes before it and passes. Reads inside a nested function are left to
 *           that function. A local copy taken before the `await` passes. No autofix: the read must move.
 * Runtime: isomorphic
 * Governing contract: ADR 0129 (the house rules ship as an oxlint jsPlugin); STA-3685 (Tanel #161).
 */
import type { AstNode } from "#core/types/ast-node.type";
import type { Rule } from "#core/types/rule.type";

/** The event members React leaves unset once the handler has yielded at an `await`. */
const CLEARED = new Set(["currentTarget", "target", "form"]);

/** The parameter names that read as an event when the type does not say so. */
const EVENT_NAMES = new Set(["event", "e", "evt", "ev"]);

/** A handler's name: `handleSubmit`, `onClick`. */
const HANDLER_NAME = /^(?:handle|on)[A-Z]/;

/** The function node types the rule follows. */
const FUNCTIONS = ["ArrowFunctionExpression", "FunctionExpression", "FunctionDeclaration"] as const;

/** One handler being walked: its event parameter's name and where its first `await` ends. */
interface Frame {
  /** The event parameter's name, or `undefined` when the function is not a React event handler. */
  readonly event: string | undefined;

  /** The source offset where the first `await` of this function ends; `undefined` until one is seen. */
  firstAwaitEnd: number | undefined;
}

/** The name an identifier or a string key spells, else `undefined`. */
const keyName = (node: AstNode | null | undefined): string | undefined => {
  if (node?.type === "Identifier" || node?.type === "JSXIdentifier") return node.name;
  if (node?.type === "Literal" && typeof node.value === "string") return node.value;
  return undefined;
};

/** Whether a type annotation names an event type: `FormEvent`, `React.FormEvent<HTMLFormElement>`. */
const isEventType = (parameter: AstNode): boolean => {
  const annotation = parameter.typeAnnotation?.typeAnnotation;
  if (annotation?.type !== "TSTypeReference") return false;
  const name = annotation.typeName;
  const last = name?.type === "TSQualifiedName" ? name.right : name;
  return (last?.name ?? "").endsWith("Event");
};

/** Whether the function is the value of a JSX `on*` attribute: `<form onSubmit={async (event) => ...}>`. */
const isJsxHandler = (fn: AstNode): boolean => {
  const container = fn.parent;
  const attribute = container?.type === "JSXExpressionContainer" ? container.parent : undefined;
  if (attribute?.type !== "JSXAttribute") return false;
  // A JSX attribute's `name` is a JSXIdentifier node, not the string the shared node type declares for identifiers.
  const name = (attribute as unknown as { readonly name?: AstNode }).name;
  return /^on[A-Z]/.test(keyName(name) ?? "");
};

/**
 * The name the function is known by: its own id, the variable or property it is assigned to, or the variable a
 * `useCallback(fn, deps)` result is assigned to.
 */
const functionName = (fn: AstNode): string | undefined => {
  const own = keyName(fn.id);
  if (own !== undefined) return own;
  let holder = fn.parent;
  const callee = holder?.type === "CallExpression" ? holder.callee : undefined;
  const calleeName =
    callee?.type === "MemberExpression" ? keyName(callee.property) : keyName(callee);
  if (calleeName === "useCallback") holder = holder?.parent;
  if (holder?.type === "VariableDeclarator") return keyName(holder.id);
  if (
    holder?.type === "Property" ||
    holder?.type === "PropertyDefinition" ||
    holder?.type === "MethodDefinition"
  ) {
    return keyName(holder.key);
  }
  return undefined;
};

/** The event parameter's name when `fn` is an async React event handler, else `undefined`. */
const handlerEvent = (fn: AstNode): string | undefined => {
  const [first] = fn.params ?? [];
  if (fn.async !== true || first?.type !== "Identifier" || first.name === undefined)
    return undefined;
  if (isEventType(first) || isJsxHandler(fn)) return first.name;
  const named = HANDLER_NAME.test(functionName(fn) ?? "");
  return named && EVENT_NAMES.has(first.name) ? first.name : undefined;
};

/** Reports `event.currentTarget`, `event.target` and `event.form` read after an async React handler's first `await`. */
export const NO_EVENT_TARGET_AFTER_AWAIT_RULE: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow reading event.currentTarget, event.target or event.form after an await in a React event handler (ADR 0129, STA-3685).",
    },
    messages: {
      afterAwait:
        "React clears {{event}}.{{member}} once the handler awaits, so this read gets null. Read it (or the form element) into a local before the first await: `const form = {{event}}.currentTarget;`.",
    },
    schema: [],
  },
  create(context) {
    // One frame per function being walked, innermost last, so an await or a read belongs to the nearest function.
    const frames: Frame[] = [];
    const enter = (node: AstNode): void => {
      frames.push({ event: handlerEvent(node), firstAwaitEnd: undefined });
    };
    const leave = (): void => {
      frames.pop();
    };
    const visitor: Record<string, (node: AstNode) => void> = {
      AwaitExpression(node) {
        const frame = frames.at(-1);
        if (frame?.event !== undefined && frame.firstAwaitEnd === undefined)
          frame.firstAwaitEnd = node.range[1];
      },
      MemberExpression(node) {
        const frame = frames.at(-1);
        if (frame?.event === undefined || frame.firstAwaitEnd === undefined) return;
        if (node.range[0] < frame.firstAwaitEnd) return;
        if (node.object?.type !== "Identifier" || node.object.name !== frame.event) return;
        const member = node.computed === true ? keyName(node.property) : node.property?.name;
        if (member === undefined || !CLEARED.has(member)) return;
        context.report({ node, messageId: "afterAwait", data: { event: frame.event, member } });
      },
    };
    for (const type of FUNCTIONS) {
      visitor[type] = enter;
      visitor[`${type}:exit`] = leave;
    }
    return visitor;
  },
};
