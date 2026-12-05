/**
 * Stackra file contract:
 * Purpose: `proseDefault`, the default a prop's description states in prose, as the structured `default` of its API
 *          row: "Defaults to 3." is `3`, "on by default" is `true`, "`line` (the default)" is `line`, and a default
 *          that is not a literal keeps its words ("the `ui` catalogue's phrase in the active locale").
 * Boundary: a pure function over one description; the props reader calls it after the `@default` and `@defaultValue`
 *           tags, which always win.
 * Runtime: node
 * Governing contract: STA-3297 (about 350 defaults per platform were stated only in prose).
 */

/** "Defaults to X", "It defaults to X": X runs to the end of its clause. */
const DEFAULTS_TO = /\bdefaults? to (.+?)(?:\.(?=\s|$)|;|$)/i;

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

/**
 * One value as the catalogue writes it: on and off are booleans, a lone backticked token loses its backticks, a
 * parenthetical aside is dropped.
 *
 * @param raw - the words that name the default.
 * @returns the value, or undefined when nothing is left.
 */
function normalise(raw: string): string | undefined {
  const trimmed = raw.replace(REASON, "").trim().replace(/[,:]$/, "");
  // "256 (16 rem)" is 256; a longer phrase keeps its brackets ("Sturges' rule (1 + log2 of the count)")
  const aside = /^(\S+)\s*\([^()]*\)$/.exec(trimmed);
  const text = aside?.[1] ?? trimmed;
  if (text === "") return undefined;
  const lower = text.toLowerCase();
  if (lower === "on" || lower === "true") return "true";
  if (lower === "off" || lower === "false") return "false";
  const token = /^`([^`]+)`$/.exec(text);
  return token?.[1] ?? text;
}

/**
 * The default `description` states, or undefined when it states none (or it cannot be read).
 *
 * @param description - the prop's JSDoc text.
 * @returns the default as the catalogue writes it.
 * @example
 * proseDefault("Draws the value axis; off by default."); // "false"
 * proseDefault("`linear` (the default) or `log`."); // "linear"
 * proseDefault("The copy button's name. Defaults to the `ui` catalogue's \"Copy\"."); // 'the `ui` catalogue\'s "Copy"'
 */
export function proseDefault(description: string): string | undefined {
  const text = description.replaceAll(/\s+/g, " ").trim();
  const to = DEFAULTS_TO.exec(text);
  if (to?.[1]) return normalise(to[1]);
  const marked = MARKED_CODE.exec(text) ?? MARKED.exec(text);
  if (marked?.[1]) return normalise(marked[1]);
  for (const pattern of [BY_DEFAULT, BY_DEFAULT_LOOSE]) {
    const by = pattern.exec(text);
    if (!by) continue;
    const before = normalise(by[1] ?? "");
    // a condition after the phrase ("on by default when there are two series") stays with the value; a reason goes
    // inside brackets ("(Mod+Enter by default) while …") the clause ends at the closing bracket
    const after = (by[2] ?? "")
      .replace(/^\s*\).*$/, "")
      .replace(REASON, "")
      .trim()
      .replace(/^,\s*/, "");
    if (before) return after ? `${before} ${after}` : before;
    const rest = after ? normalise(after) : undefined;
    if (rest) return rest;
  }
  return undefined;
}
