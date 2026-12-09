/**
 * Stackra file contract:
 * Purpose: `adrFrontmatterOf(text)`, the `status`, `supersedes` and `supersededBy` of an ADR page's frontmatter
 *          (STA-3943), read with a real YAML parser so a quoted or block list both work.
 * Boundary: pure; reads only the frontmatter block at the top of the page. A page with no frontmatter, or one that does
 *           not parse, has no status and says why in `problems`; nothing throws.
 * Runtime: node
 * Governing contract: ADR template (apps/docs/src/docs/adr/template.mdx); ADR 0547; STA-3943.
 */
import { parse } from "yaml";

import type { AdrFrontmatter } from "#node/types/adr-frontmatter.type";

/** The frontmatter block at the top of a page. */
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---/;

/**
 * One list-valued key as strings, noting what is not a string.
 *
 * @param value - the parsed value (undefined when the key is absent).
 * @param key - the key, for the problem text.
 * @param problems - collects what is wrong.
 */
function listOf(value: unknown, key: string, problems: string[]): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    problems.push(`${key} must be a list of quoted four-digit ADR numbers`);
    return [];
  }
  return value.flatMap((item): string[] => {
    if (typeof item === "string") return [item];
    problems.push(`${key} holds ${JSON.stringify(item)}; write each ADR number as a quoted string`);
    return [];
  });
}

/**
 * The status fields of an ADR page's frontmatter.
 *
 * @param text - the page.
 * @example
 * adrFrontmatterOf('---\ntitle: "A"\nstatus: superseded\nsupersededBy: ["0510"]\n---\n');
 * // { status: "superseded", supersedes: [], supersededBy: ["0510"], problems: [] }
 */
export function adrFrontmatterOf(text: string): AdrFrontmatter {
  const block = FRONTMATTER.exec(text)?.[1];
  if (block === undefined)
    return { status: undefined, supersedes: [], supersededBy: [], problems: ["no frontmatter"] };
  let data: Record<string, unknown>;
  try {
    data = (parse(block) ?? {}) as Record<string, unknown>;
  } catch (error) {
    const reason = (error as Error).message.split("\n")[0] ?? "";
    return {
      status: undefined,
      supersedes: [],
      supersededBy: [],
      problems: [`the frontmatter does not parse: ${reason}`],
    };
  }
  const problems: string[] = [];
  const status = typeof data.status === "string" ? data.status : undefined;
  if (data.status !== undefined && status === undefined) problems.push("status must be a word");
  return {
    status,
    supersedes: listOf(data.supersedes, "supersedes", problems),
    supersededBy: listOf(data.supersededBy, "supersededBy", problems),
    problems,
  };
}
