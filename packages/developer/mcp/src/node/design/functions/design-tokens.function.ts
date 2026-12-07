/**
 * Stackra file contract:
 * Purpose: `designTokens(input, sources)`, the `design_tokens` tool: the theme variables of the installed
 *          `@stackra/tokens`. With no input, the groups and counts only; with a prefix (such as `--radius`) and
 *          optionally a scheme, the matching variables with their values per scope, cut at `limit`.
 * Boundary: pure over the sources; reads the theme only.
 * Runtime: node
 * Governing contract: STA-3660 (`design:tokens` of the stackra-design kit).
 */
import type { DesignDocument } from "#node/design/types/design-document.type";
import type { DesignSources } from "#node/design/types/design-sources.type";
import type { ThemeToken } from "#node/design/types/theme-token.type";

/** The group of a variable: its first name segment, `--material-role-fab-fill` being `--material`. */
const groupOf = (name: string): string => `--${name.slice(2).split("-")[0] ?? ""}`;

/** The token with only the values that apply to `scheme`: root, theme and variant values, and that scheme's own. */
function forScheme(token: ThemeToken, scheme: "light" | "dark"): ThemeToken | null {
  const other = scheme === "light" ? "dark" : "light";
  const values = Object.fromEntries(
    Object.entries(token.values).filter(([scope]) => scope !== other),
  );
  return Object.keys(values).length === 0 ? null : { name: token.name, values };
}

/**
 * The theme's groups, or the variables that match.
 *
 * @param input - an optional name prefix, colour scheme and limit (100 by default).
 * @param sources - the design sources.
 * @example
 * designTokens({ prefix: "--radius" }, sources).tokens; // [{ name: "--radius", root: "0.5rem" }, …]
 */
export function designTokens(
  input: {
    readonly prefix?: string | undefined;
    readonly scheme?: "light" | "dark" | undefined;
    readonly limit?: number | undefined;
  },
  sources: DesignSources,
): DesignDocument {
  const set = sources.tokens();
  const source = {
    package: "@stackra/tokens",
    version: set.version,
    location: set.location.dir,
    ...(set.location.workspaceChild === null
      ? {}
      : { workspaceChild: set.location.workspaceChild }),
    file: "assets/public/themes/stackra/web.css",
    note:
      "Scopes: root, theme (the @theme inline aliases), light, dark, material:* and family:*. Media-query, contrast " +
      "and motion overrides are not read.",
  };
  if (input.prefix === undefined && input.scheme === undefined) {
    const counts = new Map<string, number>();
    for (const token of set.tokens)
      counts.set(groupOf(token.name), (counts.get(groupOf(token.name)) ?? 0) + 1);
    const big = [...counts]
      .filter(([, count]) => count >= 3)
      .toSorted((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const small = [...counts].filter(([, count]) => count < 3);
    return {
      ok: true,
      source,
      total: set.tokens.length,
      scopes: set.scopes,
      groups: Object.fromEntries(big),
      smallGroups: {
        groups: small.length,
        tokens: small.reduce((sum, [, count]) => sum + count, 0),
        names: small.map(([group]) => group).toSorted(),
      },
      next:
        'design_tokens with a prefix, for example "--radius" or "--surface", returns the variables; add scheme ' +
        '"light" or "dark" for one scheme.',
    };
  }
  const limit = input.limit ?? 100;
  const prefix = input.prefix ?? "";
  const { scheme } = input;
  const matching = set.tokens
    .filter((token) => token.name.startsWith(prefix))
    .map((token) => (scheme === undefined ? token : forScheme(token, scheme)))
    .filter((token): token is ThemeToken => token !== null);
  return {
    ok: true,
    source,
    filter: {
      ...(input.prefix === undefined ? {} : { prefix: input.prefix }),
      ...(scheme === undefined ? {} : { scheme }),
    },
    total: matching.length,
    returned: Math.min(limit, matching.length),
    ...(matching.length > limit
      ? { truncated: `Showing ${limit} of ${matching.length}; use a longer prefix or raise limit.` }
      : {}),
    tokens: matching.slice(0, limit).map((token) => ({ name: token.name, ...token.values })),
  };
}
