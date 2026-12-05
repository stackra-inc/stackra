/**
 * Stackra file contract:
 * Purpose: `proseDefault`, the default a prop's description states in prose: a literal ("Defaults to 3." is `3`,
 *          "on by default" is `true`, "`line` (the default)" is `line`) becomes the API row's structured `default`;
 *          words that are not a literal ("the `ui` catalogue's phrase in the active locale") become its
 *          `defaultNote`, so a reader never mistakes prose for a value.
 * Boundary: a pure function over one description; the props reader calls it after the `@default` and `@defaultValue`
 *           tags, which always win.
 * Runtime: node
 * Governing contract: STA-3297 (about 350 defaults per platform were stated only in prose; review M6: a value only
 *                     when it parses as a literal).
 */
import type { ProseDefault } from "./prose-default.type.ts";

/** "Defaults to X", "It defaults to X": X runs to the end of its clause (a colon before an explanation ends it too). */
const DEFAULTS_TO = /\bdefaults? to (.+?)(?:\.(?=\s|$)|;|:(?=\s)|$)/i;

/**
 * The words that mark the value before them as the default: "(the default)", "(full width, the default)",
 * "(the default: apply, save and manage)", ", the default".
 */
const MARK = String.raw`\s*(?:\((?:[^()]*?,\s*)?(?:the )?default(?:[:,][^()]*)?\)|,\s*the default\b|\s+is the default\b)`;

/** A backticked value one word before the mark ("`accent` steps (the default)" is `accent`). */
const MARKED_CODE = new RegExp(String.raw`(\`[^\`]+\`)(?:\s+\w+)?` + MARK, "i");

/** Any value right before the mark: "`x` (the default)", "True (the default)", "1 (the default)". */
const MARKED = new RegExp(String.raw`(\`[^\`]+\`|"[^"]+"|\b[\w.+-]+)` + MARK, "i");

/**
 * "X by default", X back to the clause start, with no bracket in X ("(Mod+Enter by default)" is `Mod+Enter`), or
 * "by default, X" when nothing comes before it.
 */
const BY_DEFAULT = /(?:^|[.;:!?(]\s*|,\s+)([^.;:!?()]*?)\s*\bby default\b(.*?)(?:\.(?=\s|$)|;|$)/i;

/** The same with brackets allowed in X ("side by side (bars) or overlapping (areas, lines) by default"). */
const BY_DEFAULT_LOOSE =
  /(?:^|[.;:!?]\s*|,\s+)([^.;:!?]*?)\s*\bby default\b(.*?)(?:\.(?=\s|$)|;|$)/i;

/** A reason after the value ("since the tooltip carries it", "because …") is prose, not part of the default. */
const REASON = /,?\s*\b(?:since|because|as)\b.*$/i;

/** A literal the catalogue can store as the structured default: a boolean, a number, `null` or `undefined`. */
const LITERAL = /^(?:true|false|null|undefined|-?\d+(?:\.\d+)?)$/;

/**
 * One stated default, split into a literal value or a note: on and off are booleans, a number, a quoted string or a
 * lone backticked token is a value (its backticks dropped), a parenthetical aside after one token is dropped, and
 * anything else ("today", "the `ui` catalogue's word", "true when there are two series") is kept as a note.
 *
 * @param raw - the words that name the default.
 * @returns the value or the note, or undefined when nothing is left.
 */
function split(raw: string): ProseDefault | undefined {
  const trimmed = raw.replace(REASON, "").trim().replace(/[,:]$/, "");
  // "256 (16 rem)" is 256; a longer phrase keeps its brackets ("Sturges' rule (1 + log2 of the count)")
  const aside = /^(\S+)\s*\([^()]*\)$/.exec(trimmed);
  const text = aside?.[1] ?? trimmed;
  if (text === "") return undefined;
  const lower = text.toLowerCase();
  if (lower === "on" || lower === "true") return { value: "true" };
  if (lower === "off" || lower === "false") return { value: "false" };
  if (LITERAL.test(text) || /^"[^"]*"$/.test(text)) return { value: text };
  const token = /^`([^`]+)`$/.exec(text);
  if (token?.[1]) return { value: token[1] };
  return { note: text };
}

/**
 * The default `description` states: a literal `value` the catalogue stores as the structured default, or a `note`
 * when the words are prose; undefined when it states none.
 *
 * @param description - the prop's JSDoc text.
 * @returns the value or the note.
 * @example
 * proseDefault("Draws the value axis; off by default."); // { value: "false" }
 * proseDefault("`linear` (the default) or `log`."); // { value: "linear" }
 * proseDefault("Defaults to 2: the page keeps its own `h1`."); // { value: "2" }
 * proseDefault("The day the presets count from; defaults to today."); // { note: "today" }
 */
export function proseDefault(description: string): ProseDefault | undefined {
  const text = description.replaceAll(/\s+/g, " ").trim();
  const to = DEFAULTS_TO.exec(text);
  if (to?.[1]) return split(to[1]);
  const marked = MARKED_CODE.exec(text) ?? MARKED.exec(text);
  if (marked?.[1]) return split(marked[1]);
  for (const pattern of [BY_DEFAULT, BY_DEFAULT_LOOSE]) {
    const by = pattern.exec(text);
    if (!by) continue;
    const before = split(by[1] ?? "");
    // a condition after the phrase ("on by default when there are two series") stays with it, as a note; a reason,
    // a colon's explanation ("Off by default: browsers use …") and the rest of a bracket ("(Mod+Enter by default)
    // while …") go
    const after = (by[2] ?? "")
      .replace(/^\s*[):].*$/, "")
      .replace(REASON, "")
      .trim()
      .replace(/^,\s*/, "");
    if (before && !after) return before;
    if (before) return { note: `${before.value ?? before.note ?? ""} ${after}` };
    const rest = after ? split(after) : undefined;
    if (rest) return rest;
  }
  return undefined;
}
