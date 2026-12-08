/**
 * Stackra file contract:
 * Purpose: `placesOf(code, tags, positions)`, where each position of a board sits: the overlay element around it, every
 *          `return` expression around it and every `? :` arm it sits in, read from the text. The one-main-action rule
 *          uses it: a screen has one main action, but a drawer has its own, and a sent result never draws beside its
 *          form.
 * Boundary: pure; reads text, runs nothing.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import { BOARD_OVERLAY_TAGS } from "#node/design/constants/board-overlay-tags.constant";
import { afterBraces } from "#node/design/functions/after-braces.function";
import type { BoardPlace } from "#node/design/types/board-place.type";
import type { JsxOpeningTag } from "#node/design/types/jsx-opening-tag.type";

/** A range of the source. */
type Span = { readonly start: number; readonly end: number };

/** A `return` expression and the start of the function body that holds it (-1 for none). */
type ReturnSpan = Span & { readonly fn: number };

/** A `cond ? a : b`, by the index of its `?`, its `:` and its end. */
type Ternary = { readonly question: number; readonly colon: number; readonly end: number };

const contains = (span: Span, at: number): boolean => at >= span.start && at < span.end;

/** The span of each overlay element, from its `<` to the end of its closing tag, found by matching tags in order. */
function overlaySpans(code: string, tags: readonly JsxOpeningTag[]): Span[] {
  const events: { at: number; end: number; name: string; isOpen: boolean }[] = [];
  for (const tag of tags)
    if (!tag.isSelfClosing) events.push({ at: tag.at, end: tag.end, name: tag.name, isOpen: true });
  for (const match of code.matchAll(/<\/([A-Za-z][\w.]*)\s*>/g))
    events.push({
      at: match.index,
      end: match.index + match[0].length,
      name: match[1] ?? "",
      isOpen: false,
    });
  events.sort((a, b) => a.at - b.at);
  const spans: Span[] = [];
  const open: { name: string; at: number }[] = [];
  const close = (entry: { name: string; at: number }, end: number) => {
    if (BOARD_OVERLAY_TAGS.has(entry.name)) spans.push({ start: entry.at, end });
  };
  for (const event of events) {
    if (event.isOpen) {
      open.push({ name: event.name, at: event.at });
      continue;
    }
    const index = open.map((entry) => entry.name).lastIndexOf(event.name);
    if (index === -1) continue;
    // Anything opened after it and never closed (a void tag) ends where this one does.
    for (const entry of open.splice(index).toReversed()) close(entry, event.end);
  }
  for (const entry of open) close(entry, code.length);
  // A self-closing overlay (<Modal footer={...} />) holds only its own attributes.
  for (const tag of tags)
    if (tag.isSelfClosing && BOARD_OVERLAY_TAGS.has(tag.name))
      spans.push({ start: tag.at, end: tag.end });
  return spans;
}

/** The `{ ... }` body of every function: an arrow function with a block, and a `function`. */
function functionBodies(code: string): Span[] {
  const bodies: Span[] = [];
  for (const match of code.matchAll(/=>\s*\{/g)) {
    const open = match.index + match[0].length - 1;
    bodies.push({ start: open, end: afterBraces(code, open) });
  }
  for (const match of code.matchAll(/(?<![\w$.])function(?![\w$])/g)) {
    let i = code.indexOf("(", match.index);
    if (i === -1) continue;
    for (let depth = 0; i < code.length; i += 1) {
      if (code[i] === "(") depth += 1;
      else if (code[i] === ")") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    const open = code.indexOf("{", i);
    const semicolon = code.indexOf(";", i);
    if (open !== -1 && (semicolon === -1 || open < semicolon))
      bodies.push({ start: open, end: afterBraces(code, open) });
  }
  return bodies;
}

/** Each `return` expression: from the keyword to the `;` that ends it, or the bracket that closes the block around it. */
function returnSpans(code: string, bodies: readonly Span[]): ReturnSpan[] {
  const spans: ReturnSpan[] = [];
  for (const match of code.matchAll(/(?<![\w$.])return(?![\w$])/g)) {
    let end = code.length;
    for (let i = match.index + match[0].length, depth = 0; i < code.length; i += 1) {
      const ch = code[i] ?? "";
      if ("([{".includes(ch)) depth += 1;
      else if (")]}".includes(ch)) {
        if (depth === 0) {
          end = i;
          break;
        }
        depth -= 1;
      } else if (ch === ";" && depth === 0) {
        end = i;
        break;
      }
    }
    const around = bodies
      .filter((body) => contains(body, match.index))
      .toSorted((a, b) => b.start - a.start)[0];
    spans.push({ start: match.index, end, fn: around?.start ?? -1 });
  }
  return spans;
}

/**
 * Every `cond ? a : b`. A `?` opens one at the current bracket depth, the next `:` at that depth is its colon, and a
 * `,` or `;` at that depth, or the bracket that closes the group, ends it. `?.`, `??`, and a `?` with no colon (an
 * optional property in a type) are not one.
 */
function ternaries(code: string): Ternary[] {
  const found: Ternary[] = [];
  const pending: { depth: number; question: number; colon: number }[] = [];
  let depth = 0;
  const end = (at: number, whileDepth: number) => {
    while (pending.length > 0 && (pending.at(-1)?.depth ?? -1) >= whileDepth) {
      const entry = pending.pop();
      if (entry !== undefined && entry.colon !== -1)
        found.push({ question: entry.question, colon: entry.colon, end: at });
    }
  };
  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i] ?? "";
    if ("([{".includes(ch)) depth += 1;
    else if (")]}".includes(ch)) {
      end(i, depth);
      depth -= 1;
    } else if (ch === "," || ch === ";") end(i, depth);
    else if (ch === "?") {
      const next = code[i + 1] ?? "";
      if (next === "?") i += 1;
      else if (next === "." && !/\d/.test(code[i + 2] ?? "")) i += 1;
      else if (!/[:,)=]/.test(code.slice(i + 1, i + 40).trimStart()[0] ?? ""))
        pending.push({ depth, question: i, colon: -1 });
    } else if (ch === ":") {
      // A copy of the depth for the search below, so it reads a binding the loop never changes.
      const level = depth;
      const entry = pending.findLast(
        (candidate) => candidate.depth === level && candidate.colon === -1,
      );
      if (entry !== undefined) entry.colon = i;
    }
  }
  end(code.length, 0);
  return found;
}

/**
 * Where each position sits.
 *
 * @param code - the board's source with comments and the inside of strings blanked.
 * @param tags - its JSX opening tags.
 * @param positions - indexes into `code` (the start of an element).
 * @example
 * placesOf(code, openingTags(code), [buttonAt])[0]?.overlay; // -1 when the button is on the page
 */
export function placesOf(
  code: string,
  tags: readonly JsxOpeningTag[],
  positions: readonly number[],
): BoardPlace[] {
  const overlays = overlaySpans(code, tags);
  const returns = returnSpans(code, functionBodies(code));
  const branches = ternaries(code);
  return positions.map((at) => ({
    overlay:
      overlays.filter((span) => contains(span, at)).toSorted((a, b) => b.start - a.start)[0]
        ?.start ?? -1,
    returns: returns.filter((span) => contains(span, at)),
    arms: branches.flatMap((branch): { id: number; arm: 0 | 1 }[] => {
      if (at > branch.question && at < branch.colon) return [{ id: branch.question, arm: 0 }];
      if (at > branch.colon && at < branch.end) return [{ id: branch.question, arm: 1 }];
      return [];
    }),
  }));
}
