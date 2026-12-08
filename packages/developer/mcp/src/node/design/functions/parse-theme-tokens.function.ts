/**
 * Stackra file contract:
 * Purpose: `parseThemeTokens(css)`, the custom properties of the Stackra web theme (`web.css` of `@stackra/tokens`).
 *          Only top-level blocks that name a scope are read: `@theme inline`, `:root`, the light and dark schemes and
 *          the material and family variants. Media-query, contrast and motion overrides are counted and skipped. A name
 *          declared twice in one scope keeps its last value, as the cascade does.
 * Boundary: pure; reads text.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import type { ThemeTokenSet } from "#node/design/types/theme-token-set.type";

/** Splits `text` at `separator`, ignoring separators inside parentheses, brackets and quotes. */
function splitTop(text: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = "";
  let from = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i] ?? "";
    if (quote !== "") {
      if (ch === "\\") i += 1;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(" || ch === "[") depth += 1;
    else if (ch === ")" || ch === "]") depth -= 1;
    else if (ch === separator && depth === 0) {
      parts.push(text.slice(from, i));
      from = i + 1;
    }
  }
  parts.push(text.slice(from));
  return parts;
}

/** The scope a selector stands for, or null when the block is an override this reader skips. */
function scopeOf(selector: string): string | null {
  if (selector.startsWith("@")) return selector === "@theme inline" ? "theme" : null;
  const parts = splitTop(selector, ",").map((part) => part.trim());
  if (parts.includes('[data-theme="light"]')) return "light";
  if (parts.includes('[data-theme="dark"]')) return "dark";
  if (parts.length === 1) {
    if (parts[0] === ":root") return "root";
    const variant = /^\[data-(material|family)="([\w-]+)"\]$/.exec(parts[0] ?? "");
    if (variant !== null) return `${variant[1]}:${variant[2]}`;
  }
  return null;
}

/** The top-level `selector { body }` pairs of a stylesheet, comments removed. */
function topLevelBlocks(css: string): { selector: string; body: string }[] {
  const text = css.replaceAll(/\/\*[\s\S]*?\*\//g, "");
  const blocks: { selector: string; body: string }[] = [];
  let depth = 0;
  let from = 0;
  let selector = "";
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "{") {
      if (depth === 0) {
        selector = text.slice(from, i).trim();
        from = i + 1;
      }
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        blocks.push({ selector, body: text.slice(from, i) });
        from = i + 1;
      }
    }
  }
  return blocks;
}

/**
 * The theme's variables per scope.
 *
 * @param css - the text of a theme stylesheet.
 * @example
 * parseThemeTokens(':root { --radius: 8px; } [data-theme="dark"] { --surface: #000; }').tokens;
 * // [{ name: "--radius", values: { root: "8px" } }, { name: "--surface", values: { dark: "#000" } }]
 */
export function parseThemeTokens(css: string): ThemeTokenSet {
  const byName = new Map<string, Record<string, string>>();
  const scopes: Record<string, number> = {};
  let skippedBlocks = 0;
  for (const { selector, body } of topLevelBlocks(css)) {
    const scope = scopeOf(selector);
    if (scope === null) {
      skippedBlocks += 1;
      continue;
    }
    for (const declaration of splitTop(body, ";")) {
      const match = /^\s*(--[\w-]+)\s*:\s*([\s\S]*?)\s*$/.exec(declaration);
      if (match === null) continue;
      const name = match[1] ?? "";
      const values = byName.get(name) ?? {};
      values[scope] = (match[2] ?? "").replaceAll(/\s+/g, " ");
      byName.set(name, values);
      scopes[scope] = (scopes[scope] ?? 0) + 1;
    }
  }
  return {
    tokens: [...byName].map(([name, values]) => ({ name, values })),
    scopes,
    skippedBlocks,
  };
}
