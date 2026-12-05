/**
 * Stackra file contract:
 * Purpose: `resolveBlocks(part, outputs, handles)`, the block resolver: every `{ ref: { call, path } }` value in an
 *          answer document's props is replaced by the field it names in that tool call's output (`rows.0.total`), so
 *          values come from tools only, never from the model's own text; a value that is a record's public id becomes
 *          the thread's record handle (`r1`), so no real id reaches the client.
 * Boundary: pure apart from `handles`. Only a number or a string of at most 500 characters is a value; an object, an
 *           array, a missing call or path, or a longer text is an `unresolved_ref` problem, and the caller sends
 *           nothing. Paths read own properties only (no `__proto__`, no prototype chain).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 4.3,
 *                     rule 4.
 */
import type { Json } from "@stackra/contracts";

import type { AnswerProblem } from "#contracts/types/answer-problem.type";
import type { AnswerNode } from "#contracts/wire/answer-node.type";
import type { BlocksPart } from "#contracts/wire/blocks-part.type";
import { PUBLIC_ID_PATTERN } from "#server/constants/public-id-pattern.constant";
import type { BlocksResolution } from "#server/types/blocks-resolution.type";
import type { RecordHandles } from "#server/types/record-handles.type";

/** The longest text a reference may resolve to (the answer value schema's bound). */
const MAX_TEXT = 500;

/** A whole-string public id. */
const WHOLE_ID = new RegExp(`^${PUBLIC_ID_PATTERN.source}$`, "i");

/** True when `value` is a reference value. */
function isRef(value: Json): value is { ref: { call: string; path: string } } {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const keys = Object.keys(value);
  const ref = (value as { ref?: Json }).ref;
  return (
    keys.length === 1 &&
    ref !== null &&
    typeof ref === "object" &&
    !Array.isArray(ref) &&
    typeof ref["call"] === "string" &&
    typeof ref["path"] === "string"
  );
}

/** The field at dotted `path` of `value`, own properties only. */
function at(value: unknown, path: string): unknown {
  let current = value;
  for (const key of path.split(".")) {
    if (current === null || typeof current !== "object" || !Object.hasOwn(current, key))
      return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

/**
 * The document with its references resolved.
 *
 * @example
 * const { part: resolved, problems } = resolveBlocks(draft, outputsOfTheRun, handlesOfTheThread);
 */
export function resolveBlocks(
  part: BlocksPart,
  outputs: ReadonlyMap<string, unknown>,
  handles: RecordHandles,
): BlocksResolution {
  const problems: AnswerProblem[] = [];
  const valueOf = (value: Json, path: string, block: string, key = ""): Json => {
    // A handle the model typed must be one this thread gave for a record read for the person.
    if (key === "handle" && typeof value === "string" && handles.idOf(value) === undefined) {
      problems.push({ path, code: "unknown_handle", block });
      return value;
    }
    if (isRef(value)) {
      const found = outputs.has(value.ref.call)
        ? at(outputs.get(value.ref.call), value.ref.path)
        : undefined;
      if (typeof found === "number" && Number.isFinite(found)) return found;
      if (typeof found === "string" && found.length <= MAX_TEXT)
        return WHOLE_ID.test(found) ? (handles.handleFor(found) ?? "") : found;
      problems.push({ path, code: "unresolved_ref", block });
      return null;
    }
    if (Array.isArray(value)) return value.map((each) => valueOf(each, path, block));
    if (value !== null && typeof value === "object")
      return Object.fromEntries(
        Object.entries(value).map(([name, inner]) => [name, valueOf(inner, path, block, name)]),
      );
    return value;
  };
  const nodeOf = (node: AnswerNode, path: string): AnswerNode => ({
    ...node,
    ...(node.props === undefined
      ? {}
      : {
          props: Object.fromEntries(
            Object.entries(node.props).map(([name, value]) => [
              name,
              valueOf(value, path, node.block, name),
            ]),
          ),
        }),
    ...(node.children === undefined
      ? {}
      : {
          children: node.children.map((child, index) => nodeOf(child, `${path}.children.${index}`)),
        }),
  });
  return {
    part: { ...part, blocks: part.blocks.map((node, index) => nodeOf(node, String(index))) },
    problems,
  };
}
