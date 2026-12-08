/**
 * Stackra file contract:
 * Purpose: `lintBoard(file, source, icons)`, the lint rules of a board, read from its text: TypeScript off switches
 *          (`ts-directive`, `as-any`), imports outside the board allow-list (`import-allowlist`), raw colours
 *          (`raw-colour`), icon names the installed `@stackra/ui` does not draw (`unknown-icon`) and, in a `.tsx` file,
 *          an empty board (`empty-board`), literal sizes (`literal-size`), raw HTML elements (`raw-element`), inline
 *          styles (`inline-style`), class names that are not token-scale utilities or do not mirror (`class-name`),
 *          HeroUI and DOM prop names (`prop-map`) and a second main action that can draw with the first
 *          (`main-action`). Each finding names the Stackra way.
 * Boundary: pure; reads the given text, runs nothing. A name that reaches an icon prop through a variable is not read.
 * Runtime: node
 * Governing contract: STA-3660 (the board checker of the stackra-design kit; the hard rules of the stackra-ui skill).
 */
import { JSX_RAW_TAGS } from "#node/design/constants/jsx-raw-tags.constant";
import { afterString } from "#node/design/functions/after-string.function";
import { blankStrings } from "#node/design/functions/blank-strings.function";
import { canDrawTogether } from "#node/design/functions/can-draw-together.function";
import { openingTags } from "#node/design/functions/opening-tags.function";
import { placesOf } from "#node/design/functions/places-of.function";
import { stringRanges } from "#node/design/functions/string-ranges.function";
import { stripComments } from "#node/design/functions/strip-comments.function";
import type { BoardFinding } from "#node/design/types/board-finding.type";

type Severity = BoardFinding["severity"];

// Spaces are optional: import{A}from"x" and export*from"x" are imports. A dynamic import may use a backtick.
const IMPORT =
  /(?:^|[\s;{}])(?:import|export)(?![\w$])[^"'`;]*?\bfrom\s*["']([^"'\n]+)["']|(?:^|[\s;{}])import\s*["']([^"'\n]+)["']|\b(?:import|require)\s*\(\s*["'`]([^"'`\n$]+)["'`]/g;

// What a board may import besides its own relative files, each matched whole: React, the components, the shared prop
// and engine types (@stackra/ui/contracts), the rich text editor (@stackra/ui/rich-text) and the date values the date
// components take and give (@internationalized/date).
const ALLOWED_IMPORTS: ReadonlySet<string> = new Set([
  "react",
  "@stackra/ui/react",
  "@stackra/ui/contracts",
  "@stackra/ui/rich-text",
  "@internationalized/date",
]);

// Mounting an app is not drawing a screen. A file outside a board (the console's entry, a route) may mount.
const MOUNT_IMPORT = "react-dom/client";
const isBoardFile = (file: string): boolean =>
  /\.board\.tsx?$/.test(file) || file.split(/[\\/]/).slice(0, -1).includes("boards");

const IMPORT_HINTS: Readonly<Record<string, string>> = {
  "@heroui/react": "Stackra wraps HeroUI: import the component from @stackra/ui/react.",
  "lucide-react":
    'Icons are named, not imported: use an icon prop such as startIcon="check", or Icon from @stackra/ui/react.',
  "@stackra/ui":
    "The bare entry is not for boards. Components come from @stackra/ui/react, shared types from @stackra/ui/contracts.",
  [MOUNT_IMPORT]:
    "A board draws and never mounts: the app, or the tool that shows the board, calls createRoot. Mount from a file " +
    "outside the boards folder.",
};

const TW_PREFIX =
  "(?:bg|text|border|outline|ring|fill|stroke|from|via|to|decoration|divide|shadow|accent|caret|placeholder)";
const TW_PALETTE =
  "(?:slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|" +
  "blue|indigo|violet|purple|fuchsia|pink|rose)";
const HEX = "#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\\w-])";
const COLOUR_FUNCTION = "(?:rgba?|hsla?|oklch|oklab|hwb|color-mix)\\(";
// One pattern, most specific first, so bg-[#fff] is one finding and not two.
const RAW_COLOUR = new RegExp(
  [
    `\\b${TW_PREFIX}-\\[(?:${HEX}|${COLOUR_FUNCTION})[^\\]\\n]*\\]`, // bg-[#fff]
    `\\b${TW_PREFIX}-(?:${TW_PALETTE}-(?:50|[1-9]00|950)|white|black)(?![\\w-])`, // bg-red-500, text-white
    `(?<![A-Za-z0-9&/])${HEX}`, // #16a34a, but not a link's fragment; isColourHex decides in prose
    `\\b${COLOUR_FUNCTION}`, // rgb(, hsl(, oklch(
  ].join("|"),
  "g",
);

// A bare hex is a colour when it is the whole string, sits in a colour property, a length-then-colour value or an
// arbitrary class value. In longer text "#1042" is an order number and "#fade" a tag: only 6 or 8 digits with a hex
// letter still count.
const COLOUR_CONTEXT =
  /(?:colou?r|fill|stroke|background|border|outline|shadow|gradient|stop)[\w-]*\s*[:=][^;]*$|\d(?:px|r?em|%|deg)(?:[\s_]+[a-z-]+)*[\s_]+$|\[[^\]\s]*$/i;

function isColourHex(
  text: string,
  at: number,
  hex: string,
  literals: readonly (readonly [number, number])[],
): boolean {
  const literal = literals.find(([start, end]) => at > start && at < end);
  if (literal !== undefined) {
    if (text.slice(literal[0] + 1, literal[1] - 1).trim() === hex) return true;
    if (COLOUR_CONTEXT.test(text.slice(literal[0] + 1, at))) return true;
  }
  return /[a-f]/i.test(hex) && (hex.length === 7 || hex.length === 9);
}

// The only classes a board may carry: a token-scale size or space utility. Not space-x or any physical side (they do
// not mirror), not an arbitrary value; colours are the raw-colour rule's.
const CLASS_SCALE =
  "(?:\\d+(?:\\.\\d+)?|px|full|screen|auto|min|max|fit|\\d+/\\d+|xs|sm|md|lg|xl|[2-7]xl|prose)";
const TOKEN_CLASS = new RegExp(
  `^(?:[a-z0-9-]+:)*-?(?:p|px|py|pt|pb|ps|pe|m|mx|my|mt|mb|ms|me|gap|gap-x|gap-y|h|w|size|min-h|min-w|max-h|max-w)-${CLASS_SCALE}$`,
);
const PHYSICAL_CLASS =
  /^(?:[a-z0-9-]+:)*-?(?:(?:ml|mr|pl|pr|left|right|float|origin|translate-x|space-x|scroll-m[lr]|scroll-p[lr])(?:-|$)|rounded-(?:[lr]|[tb][lr])(?:-|$)|border-[lr](?:-|$)|text-(?:left|right)$)/;

/** The classes of a className written as one plain string, or undefined when its value is an expression. */
function literalClasses(value: string): string[] | undefined {
  const match = /^(["'])([^"'`$]*)\1$|^\{\s*(["'`])([^"'`$]*)\3\s*\}$/.exec(value.trim());
  const list = match?.[2] ?? match?.[4];
  return list === undefined ? undefined : list.split(/\s+/).filter((name) => name !== "");
}

const RAW_ELEMENT_HINTS: readonly (readonly [RegExp, string])[] = [
  [
    /^(div|span|section|article|main|header|footer|aside|nav)$/,
    "Use Stack, Cluster, Grid, Card or Section.",
  ],
  [/^button$/, "Use Button or IconButton."],
  [/^a$/, "Use Link or ButtonLink."],
  [/^h[1-6]$/, "Use Heading."],
  [/^(p|small|strong|em|b|i|label)$/, "Use Text."],
  [/^(ul|ol|li|dl|dt|dd)$/, "Use List or PropertyList."],
  [/^(table|thead|tbody|tr|td|th)$/, "Use Table or DataTable."],
  [/^(input|select|textarea|form)$/, "Use the form components: TextField, Select, TextArea, Form."],
  [/^img$/, "Use Image or Avatar."],
];

// HeroUI and DOM habits, and what Stackra calls the same thing.
const PROP_MAP: Readonly<Record<string, string>> = {
  isPending: "isPending is the HeroUI name. Stackra uses isLoading.",
  fullWidth: "fullWidth is the HeroUI name. Stackra uses isFullWidth.",
  isIconOnly: "isIconOnly is the HeroUI way. Use IconButton with an icon and a label.",
  onClick: "onClick is the DOM name. Stackra uses onPress.",
  color: "color is the HeroUI name. Stackra uses tone for meaning and variant for emphasis.",
};

const ICON_PROP = /^(?:icon|[a-z]\w*Icon)$/;
// A name where a value stands: alone, a branch of ? and :, or the fallback of || and ??.
const ICON_VALUE = /(?:^|[{?:|&])\s*(["'`])([^"'`\n{}$]*)\1(?=\s*(?:$|[}:|&)]))/g;
// The same name as an object property: { icon: "list" } in a list of items or in a fixture.
const ICON_PROPERTY = /\b(?:icon|[a-z]\w*Icon)\s*:\s*(["'`])([^"'`\n{}$]*)\1/g;

// A size prop or property: width and height with min, max or default and item, column, row or icon in front, and
// size. Not pageSize or fontSize: those are not lengths here.
const SIZE_NAME =
  /^(?:(?:min|max|default)?(?:item|column|row|icon)?(?:width|height)|(?:default|icon|item)?size)$/i;
const NUMBER = /^-?\d+(?:\.\d+)?$/;
const WITH_UNIT = /^-?\d+(?:\.\d+)?(?:px|rem|em)$/;

/** "unit" for "30rem" or "12px", "number" for 132, {176} or "132", else undefined (0 resets a size; it is no size). */
function literalSize(value: string): "number" | "unit" | undefined {
  const inner = value.trim().replace(/^\{\s*([\s\S]*?)\s*\}$/, "$1");
  const quoted = /^(["'`])([^"'`$]*)\1$/.exec(inner);
  const body = (quoted === null ? inner : (quoted[2] ?? "")).trim();
  if (WITH_UNIT.test(body) && quoted !== null) return "unit";
  return NUMBER.test(body) && Number(body) !== 0 ? "number" : undefined;
}

/** The registered names that share the most words with an unknown one: check-circle finds circle-check. */
function closeNames(name: string, icons: ReadonlySet<string>): string[] {
  const words = new Set(name.split("-").filter((word) => !/^\d+$/.test(word)));
  const shared = (other: string) => other.split("-").filter((word) => words.has(word)).length;
  const most = Math.max(0, ...[...icons].map(shared));
  return most === 0 ? [] : [...icons].filter((other) => shared(other) === most).slice(0, 3);
}

/**
 * The findings of one board file. A `.ts` file gets the import, colour and icon-property rules; a `.tsx` file is a
 * board and gets every rule.
 *
 * @param file - the file's path from the project folder (it names the findings and decides the board rules).
 * @param source - its text.
 * @param icons - the icon names that draw (the defaults and the app's own); empty skips the icon rule.
 * @example
 * lintBoard("boards/a.board.tsx", '<div onClick={go} />', icons).map((finding) => finding.rule);
 * // ["raw-element", "prop-map", …]
 */
export function lintBoard(
  file: string,
  source: string,
  icons: ReadonlySet<string>,
): BoardFinding[] {
  const text = stripComments(source);
  const findings: BoardFinding[] = [];
  const add = (at: number, rule: string, message: string, severity: Severity = "error") =>
    findings.push({ file, line: text.slice(0, at).split("\n").length, rule, severity, message });

  // A directive turns the type check off for the file or a line, so the errors below it are never seen. Comments
  // are blanked in `text`, so a match is a real directive only where `text` is blank.
  for (const match of source.matchAll(/@ts-(?:nocheck|ignore|expect-error)\b/g)) {
    if (text[match.index] !== " ") continue;
    add(
      match.index,
      "ts-directive",
      `${match[0]} switches the type check off, so wrong props and values pass unseen. Fix the type error instead.`,
    );
  }
  const code = blankStrings(text);
  for (const match of code.matchAll(/\bas\s+any\b/g))
    add(
      match.index,
      "as-any",
      "as any switches the type check off for this value. Use the real type.",
      "warning",
    );

  for (const match of text.matchAll(IMPORT)) {
    const from = match[1] ?? match[2] ?? match[3] ?? "";
    if (ALLOWED_IMPORTS.has(from) || from.startsWith("./") || from.startsWith("../")) continue;
    if (from === MOUNT_IMPORT && !isBoardFile(file)) continue;
    const hint =
      IMPORT_HINTS[from] ??
      "A board imports only @stackra/ui/react, @stackra/ui/contracts, @stackra/ui/rich-text, " +
        "@internationalized/date, react and its own relative files.";
    add(
      match.index + match[0].lastIndexOf(from),
      "import-allowlist",
      `Import "${from}" is not allowed in a board. ${hint}`,
    );
  }
  const literals = stringRanges(text);
  for (const match of text.matchAll(RAW_COLOUR)) {
    if (match[0].startsWith("#") && !isColourHex(text, match.index, match[0], literals)) continue;
    add(
      match.index,
      "raw-colour",
      `Raw colour "${match[0].replace(/\($/, "()")}". The theme owns every colour: use a tone or variant prop.`,
    );
  }
  // Only names written as text are read. A name that arrives through a variable is caught when the board is drawn.
  const seenIcons = new Set<number>();
  const icon = (endsAt: number, name: string) => {
    const at = endsAt - 1 - name.length;
    if (icons.size === 0 || icons.has(name) || seenIcons.has(at)) return;
    seenIcons.add(at);
    const close = closeNames(name, icons);
    const hint =
      close.length > 0
        ? `Close: ${close.join(", ")}.`
        : "The names are the keys of UI_ICONS in @stackra/ui.";
    add(
      at,
      "unknown-icon",
      `Icon "${name}" is not one of the ${icons.size} names Stackra draws by default, so it draws nothing. ${hint}`,
    );
  };
  for (const match of text.matchAll(ICON_PROPERTY))
    icon(match.index + match[0].length, match[2] ?? "");
  if (!file.endsWith(".tsx")) return findings;
  // An empty board has nothing to check and nothing to draw; a board that exports nothing cannot be drawn.
  if (text.trim() === "") add(0, "empty-board", "The board is empty: it holds no code.");
  else if (!/\bexport\b/.test(text))
    add(
      0,
      "empty-board",
      "The board exports nothing, so it cannot be drawn. Export the component.",
      "warning",
    );

  // A size written as a number, or a number with a unit, as an object property (a column's width) or a prop below.
  const sizeFinding = (at: number, snippet: string, kind: "number" | "unit") =>
    kind === "unit"
      ? add(
          at,
          "literal-size",
          `Literal size "${snippet}". A size with a unit bypasses the tokens: use a token-scale prop (size="md", ` +
            'gap="lg") or a layout part.',
        )
      : add(
          at,
          "literal-size",
          `Literal size "${snippet}". A plain number is a pixel size the theme does not own: use a token-scale prop ` +
            '(size="md", gap="lg") or a layout part. Where the component takes only pixels, keep it and record the ' +
            "gap in GAPS.md.",
          "warning",
        );
  for (const match of code.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)\s*:\s*/g)) {
    // Only a property of an object literal: after { , or (, so a branch of a ternary or a label is not read.
    if (!SIZE_NAME.test(match[1] ?? "") || !/[{,(]$/.test(code.slice(0, match.index).trimEnd()))
      continue;
    const start = match.index + match[0].length;
    const end = /["'`]/.test(text[start] ?? "")
      ? afterString(text, start)
      : start + (/^-?\d+(?:\.\d+)?(?![\w.%])/.exec(text.slice(start))?.[0].length ?? 0);
    const kind = end > start ? literalSize(text.slice(start, end)) : undefined;
    if (kind !== undefined)
      sizeFinding(match.index, `${match[1]}: ${text.slice(start, end)}`, kind);
  }

  // Icon, however the board imports it: import { Icon as I } and import * as UI both draw names.
  const iconTags = new Set(["Icon"]);
  for (const match of text.matchAll(
    /\bimport\s*(?:type\s*)?(?:[\w$]+\s*,\s*)?(?:\{([^}]*)\}|\*\s*as\s+([\w$]+))\s*from\s*["']@stackra\/ui\/react["']/g,
  )) {
    for (const named of (match[1] ?? "").matchAll(/(?:^|,)\s*(?:type\s+)?Icon\s+as\s+([\w$]+)/g))
      iconTags.add(named[1] ?? "");
    if (match[2] !== undefined) iconTags.add(`${match[2]}.Icon`);
  }
  const mainActions: { at: number; tagAt: number }[] = [];
  const tags = openingTags(text);
  for (const tag of tags) {
    const isRaw = JSX_RAW_TAGS.has(tag.name);
    if (isRaw) {
      const hint =
        RAW_ELEMENT_HINTS.find(([pattern]) => pattern.test(tag.name))?.[1] ??
        "Use a component from @stackra/ui/react.";
      add(tag.at, "raw-element", `Raw <${tag.name}> in a board. ${hint}`);
    }
    for (const attribute of tag.attributes) {
      // color is the real prop of the colour components: ColorSwatch, ColorField, ColorPicker.
      const mapped =
        attribute.name === "color" && /^(?:\w+\.)?Color[A-Z]/.test(tag.name)
          ? undefined
          : PROP_MAP[attribute.name];
      const namesIcon =
        ICON_PROP.test(attribute.name) || (iconTags.has(tag.name) && attribute.name === "name");
      // A value that holds an element is skipped here: the element inside is read as a tag of its own.
      if (namesIcon && !/<[A-Za-z]/.test(attribute.value))
        for (const match of attribute.value.matchAll(ICON_VALUE))
          icon(attribute.valueAt + match.index + match[0].length, match[2] ?? "");
      const size =
        isRaw || !SIZE_NAME.test(attribute.name) ? undefined : literalSize(attribute.value);
      if (size !== undefined)
        sizeFinding(
          attribute.at,
          text.slice(attribute.at, attribute.valueAt + attribute.value.length),
          size,
        );
      if (attribute.name === "style")
        add(
          attribute.at,
          "inline-style",
          "Inline style. Use a component prop (gap, align, size, tone, variant): the theme owns spacing and colour.",
        );
      else if (attribute.name === "className") {
        const classes = literalClasses(attribute.value);
        const physical = (classes ?? []).filter(
          (name) => PHYSICAL_CLASS.test(name) || name.includes("["),
        );
        const loose = (classes ?? []).filter(
          (name) => !TOKEN_CLASS.test(name) && !physical.includes(name),
        );
        if (classes === undefined)
          add(
            attribute.at,
            "class-name",
            "className written as an expression, so its classes cannot be read. Write one plain string of " +
              "token-scale utilities (py-8, h-4, w-full), and only where no prop exists.",
            "warning",
          );
        if (physical.length > 0)
          add(
            attribute.at,
            "class-name",
            `className ${physical.join(" ")}: a physical side or an arbitrary value. It does not mirror in RTL and ` +
              "bypasses the tokens. Use a prop, or a logical utility (ps-, pe-, ms-, me-).",
          );
        if (loose.length > 0)
          add(
            attribute.at,
            "class-name",
            `className ${loose.join(" ")}: not a token-scale size or space utility (py-8, h-4, w-full). Layout comes ` +
              "from Stack, Cluster, Grid and Center.",
            "warning",
          );
      } else if (mapped !== undefined && !isRaw)
        add(attribute.at, "prop-map", `<${tag.name}> ${mapped}`);
      else if (attribute.name === "variant" && /(["'`])core\1/.test(attribute.value))
        mainActions.push({ at: attribute.at, tagAt: tag.at });
    }
  }
  // A screen has one main action, counted among the buttons that can be drawn together: a button in another overlay,
  // in another `return`, or in the other arm of a `? :` is not a second one.
  const places = placesOf(
    code,
    tags,
    mainActions.map((action) => action.tagAt),
  );
  for (const [index, action] of mainActions.entries()) {
    const here = places[index];
    if (here === undefined) continue;
    const earlier = mainActions.findIndex((_other, before) => {
      const there = places[before];
      return before < index && there !== undefined && canDrawTogether(there, here);
    });
    if (earlier === -1) continue;
    const line = text.slice(0, mainActions[earlier]?.at ?? 0).split("\n").length;
    add(
      action.at,
      "main-action",
      `Another variant="core" that can draw with the one on line ${line}. A screen has one main action; a button ` +
        "in another overlay or another branch is not counted.",
      "warning",
    );
  }
  return findings;
}
