/**
 * Stackra file contract:
 * Purpose: `renderResolvedRunway(resolved)`, a resolved runway as YAML with every value marked by its source in a
 *          trailing comment (`port: 4000 # built-in`): the text `stackra runway show` prints (plan item A42,
 *          recommendation 3).
 * Boundary: pure; prints the value as given, in its key order. Block mappings, flow arrays (a higher layer replaces
 *           an array whole, so it is one value with one source), plain scalars where YAML reads them back as the same
 *           string and JSON-quoted ones elsewhere, so the output parses back to the value. Runway files hold secret
 *           NAMES only, so nothing here can print a secret value.
 * Runtime: isomorphic
 * Governing contract: ADR 0296; ADR 0173 (names only); plan A42 (recommendation 3).
 */
import type { ResolvedRunway } from "#core/types/resolved-runway.type";

/** A plain object as YAML parses a mapping. */
function isMapping(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Strings YAML would read as another type (a boolean, null, a number) when written plain. */
const RESERVED = /^(?:true|false|yes|no|on|off|y|n|null|~)$/i;

/**
 * A string that is safe plain: it starts with a letter, `_` or `/` (`@` is reserved at the start, and `.inf` is a
 * number) and holds no YAML indicator such as `:`, `#`, `{` or a space.
 */
const PLAIN = /^[A-Za-z_/][\w./@-]*$/;

/** A key that is safe plain (`$schema`, `queue.broker`, `otel-lgtm`). */
const PLAIN_KEY = /^[A-Za-z_$][\w.$-]*$/;

/** `value` as one line of YAML: plain where safe, else JSON, which YAML reads as a flow value. */
function inline(value: unknown): string {
  if (typeof value === "string")
    return PLAIN.test(value) && !RESERVED.test(value) ? value : JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => inline(item)).join(", ")}]`;
  if (isMapping(value)) return Object.keys(value).length === 0 ? "{}" : JSON.stringify(value);
  return value === undefined ? "null" : String(value);
}

/** A mapping key, quoted when YAML would not read it back as the same string. */
const keyText = (key: string): string =>
  PLAIN_KEY.test(key) && !RESERVED.test(key) ? key : JSON.stringify(key);

/**
 * The resolved runway as YAML, every leaf followed by `# <source>`.
 *
 * @param resolved - a runway from `resolveRootRunway` or `resolveMemberRunway` (its value and entries).
 * @example
 * renderResolvedRunway(resolveRootRunway({ version: 3, project: "shop", environments: {} }));
 * // "version: 3 # root\nproject: shop # root\nenvironments:\n  dev:\n    infra:\n …"
 */
export function renderResolvedRunway(resolved: Pick<ResolvedRunway, "value" | "entries">): string {
  const sources = new Map(
    resolved.entries.map(({ path, source }) => [JSON.stringify(path), source]),
  );
  const lines: string[] = [];
  /** Writes the keys of `mapping` at `path`, two spaces deeper per level. */
  const write = (mapping: Record<string, unknown>, path: readonly string[]): void => {
    const indent = "  ".repeat(path.length);
    for (const [key, value] of Object.entries(mapping)) {
      const at = [...path, key];
      if (isMapping(value) && Object.keys(value).length > 0) {
        lines.push(`${indent}${keyText(key)}:`);
        write(value, at);
        continue;
      }
      const source = sources.get(JSON.stringify(at));
      lines.push(
        `${indent}${keyText(key)}: ${inline(value)}${source === undefined ? "" : ` # ${source}`}`,
      );
    }
  };
  if (isMapping(resolved.value)) write(resolved.value, []);
  return lines.length === 0 ? "" : `${lines.join("\n")}\n`;
}
