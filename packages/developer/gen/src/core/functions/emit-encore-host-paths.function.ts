/**
 * Stackra file contract:
 * Purpose: `emitEncoreHostPaths(tsconfig, paths)`, the tsconfig.json of an existing Encore app with gen's block in its
 *          `compilerOptions.paths` set to `paths`: the `#` imports of the app's Stackra members, which Encore's parser
 *          resolves only through the app's root tsconfig. The block sits between the two `ENCORE_HOST_PATHS_MARKERS`
 *          lines; a second run replaces it, and the first run opens it at the top of `paths` (or adds
 *          a `paths` to `compilerOptions`). Every other byte of the file, comments included, stays the host's.
 * Boundary: pure text; returns undefined when the file has no `compilerOptions` object to place the block in. The
 *           block never ends in a trailing comma before `}` (Encore reads the file as JSON with comments, not
 *           trailing commas); it takes one only when another entry follows it.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-11-30: a member of an existing Encore app); STA-2932.
 */
import { ENCORE_HOST_PATHS_MARKERS } from "#core/constants/encore-host-paths-markers.constant";

const { begin: ENCORE_HOST_PATHS_BEGIN, end: ENCORE_HOST_PATHS_END } = ENCORE_HOST_PATHS_MARKERS;

/** The text after `from`, past whitespace and comments: what the block is followed by. */
function nextToken(text: string, from: number): string {
  const rest = text.slice(from).replace(/^(?:\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*/, "");
  return rest.charAt(0);
}

/** The entries of the block, each key's targets one per line, at `indent`. */
function entries(paths: Readonly<Record<string, readonly string[]>>, indent: string): string[] {
  return Object.entries(paths).map(([key, targets]) =>
    [
      `${indent}${JSON.stringify(key)}: [`,
      targets.map((target) => `${indent}  ${JSON.stringify(target)}`).join(",\n"),
      `${indent}]`,
    ].join("\n"),
  );
}

/** The whole block at `indent`, with a trailing comma when `comma` (another entry follows it). */
function block(
  paths: Readonly<Record<string, readonly string[]>>,
  indent: string,
  comma: boolean,
): string {
  const body = entries(paths, indent).join(",\n");
  return [
    `${indent}${ENCORE_HOST_PATHS_BEGIN}`,
    ...(body === "" ? [] : [`${body}${comma ? "," : ""}`]),
    `${indent}${ENCORE_HOST_PATHS_END}`,
  ].join("\n");
}

/** The indentation of the line that holds `index`. */
function indentAt(text: string, index: number): string {
  const start = text.lastIndexOf("\n", index - 1) + 1;
  return /^[ \t]*/.exec(text.slice(start))?.[0] ?? "";
}

/**
 * The host tsconfig `tsconfig` with gen's `paths` block set to `paths`.
 *
 * @param tsconfig - the host app's tsconfig.json as it is on disk.
 * @param paths - each `#` key and its targets, relative to the tsconfig's folder, in the order to write them.
 * @example
 * emitEncoreHostPaths('{\n  "compilerOptions": {\n    "strict": true\n  }\n}\n', { "#node/*": ["./sales/src/node/*.ts"] });
 * // '{\n  "compilerOptions": {\n    "paths": {\n      // stackra gen: …\n      "#node/*": [\n …'
 */
export function emitEncoreHostPaths(
  tsconfig: string,
  paths: Readonly<Record<string, readonly string[]>>,
): string | undefined {
  const begin = tsconfig.indexOf(ENCORE_HOST_PATHS_BEGIN);
  const end = begin === -1 ? -1 : tsconfig.indexOf(ENCORE_HOST_PATHS_END, begin);
  if (begin !== -1 && end !== -1) {
    const from = tsconfig.lastIndexOf("\n", begin - 1) + 1;
    const to = end + ENCORE_HOST_PATHS_END.length;
    const comma = nextToken(tsconfig, to) !== "}";
    return (
      tsconfig.slice(0, from) + block(paths, indentAt(tsconfig, begin), comma) + tsconfig.slice(to)
    );
  }
  const open = /"paths"\s*:\s*\{/.exec(tsconfig);
  if (open !== null) {
    const at = open.index + open[0].length;
    const indent = `${indentAt(tsconfig, open.index)}  `;
    const comma = nextToken(tsconfig, at) !== "}";
    return `${tsconfig.slice(0, at)}\n${block(paths, indent, comma)}${comma ? "" : "\n"}${
      comma
        ? tsconfig.slice(at)
        : tsconfig.slice(at).replace(/^\s*/, indentAt(tsconfig, open.index))
    }`;
  }
  const options = /"compilerOptions"\s*:\s*\{/.exec(tsconfig);
  if (options === null) return undefined;
  const at = options.index + options[0].length;
  const indent = `${indentAt(tsconfig, options.index)}  `;
  const more = nextToken(tsconfig, at) !== "}";
  const opened = `\n${indent}"paths": {\n${block(paths, `${indent}  `, false)}\n${indent}}${more ? "," : ""}`;
  return `${tsconfig.slice(0, at)}${opened}${
    more
      ? tsconfig.slice(at)
      : `\n${tsconfig.slice(at).replace(/^\s*/, indentAt(tsconfig, options.index))}`
  }`;
}
