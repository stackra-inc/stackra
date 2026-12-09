#!/usr/bin/env node
/**
 * Stackra file contract:
 * Purpose: `node tools/scripts/adr-frontmatter.mjs [--write] [--rulings] [--date YYYY-MM-DD]` (STA-3943, STA-3945): the
 *          backfill of the machine-readable ADR status. Default mode reports what it would change. `--write` adds the
 *          frontmatter keys `status`, `supersedes` and `supersededBy` to every ADR page that lacks them (`status` from the
 *          description's leading word, `supersededBy` from "Superseded by NNNN", `supersedes` as the inverse of every
 *          `supersededBy`), never overwriting a key already written. `--rulings` (with `--write`) adds the standard
 *          "Ruling note" to every Accepted ADR that names a retired term of `apps/docs/adr/retired-terms.yaml` and has
 *          no ruling note yet, after the page's file-contract comment.
 * Boundary: reads and writes only `apps/docs/src/docs/adr/NNNN-*.mdx`; idempotent (a second run changes nothing);
 *           pages whose description opens with no status are reported, not guessed. The exported functions are pure.
 * Runtime: node
 * Governing contract: ADR 0547; ADR template (apps/docs/src/docs/adr/template.mdx); STA-3943; STA-3945.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

/** The folder of ADR pages, repository-relative. */
export const ADR_DIR = "apps/docs/src/docs/adr";

/** The register of retired terms, repository-relative. */
export const TERMS_PATH = "apps/docs/adr/retired-terms.yaml";

/** An ADR page file name: number, dash, slug. */
const PAGE = /^(\d{4})-.+\.mdx$/;

/** The frontmatter block at the top of a page. */
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---/;

/** A ruling note, as `checkRetiredTerms` reads it. */
export const RULING_NOTE = /Ruling note\s+\d{4}-\d{2}-\d{2}/;

/** The leading status of a description, and the numbers after "Superseded by". */
const LEADING =
  /^\s*(accepted|proposed|deferred|rejected|superseded)\b(?:\s+by\s+(\d{4}(?:\s*(?:,|and|&)\s*\d{4})*))?/i;

/** The frontmatter of a page as data (empty when it has none or does not parse). */
export function frontmatterOf(text) {
  const block = FRONTMATTER.exec(text)?.[1];
  if (block === undefined) return {};
  try {
    return parse(block) ?? {};
  } catch {
    return {};
  }
}

/** `{ status, by }` from a description: the lower-case status word and the superseding numbers. */
export function statusOfDescription(description) {
  const match = LEADING.exec(String(description ?? ""));
  if (!match) return undefined;
  return {
    status: match[1].toLowerCase(),
    by: [...(match[2] ?? "").matchAll(/\d{4}/g)].map((m) => m[0]),
  };
}

/** `["0001", "0002"]` as a flow list the way the frontmatter writes it. */
const list = (numbers) => `[${numbers.map((n) => `"${n}"`).join(", ")}]`;

/**
 * The text with `lines` inserted after the frontmatter's `description:` line (or its last line).
 *
 * @param {string} text - the page.
 * @param {readonly string[]} lines - the frontmatter lines to add.
 */
export function insertFrontmatterLines(text, lines) {
  if (lines.length === 0) return text;
  const block = FRONTMATTER.exec(text);
  if (!block) return text;
  const rows = block[1].split("\n");
  const at = rows.findLastIndex((row) => row.startsWith("description:"));
  rows.splice(at === -1 ? rows.length : at + 1, 0, ...lines);
  return `---\n${rows.join("\n")}\n---${text.slice(block[0].length)}`;
}

/**
 * What the backfill adds to each page.
 *
 * @param {readonly { path: string, number: string, text: string }[]} pages - the ADR pages.
 * @returns {{ edits: Map<string, string>, unreadable: string[] }} the new text of each changed page, and the pages whose
 *   description opens with no status (left alone).
 */
export function backfillFrontmatter(pages) {
  const known = pages.map((page) => {
    const front = frontmatterOf(page.text);
    const described = statusOfDescription(front.description);
    const status = typeof front.status === "string" ? front.status : described?.status;
    const supersededBy = Array.isArray(front.supersededBy)
      ? front.supersededBy.map(String)
      : status === "superseded"
        ? (described?.by ?? [])
        : [];
    return { ...page, front, status, supersededBy };
  });
  const inverse = new Map();
  for (const page of known)
    for (const by of page.supersededBy) inverse.set(by, [...(inverse.get(by) ?? []), page.number]);
  const edits = new Map();
  const unreadable = [];
  for (const page of known) {
    if (page.status === undefined) {
      unreadable.push(page.path);
      continue;
    }
    const lines = [];
    if (page.front.status === undefined) lines.push(`status: ${page.status}`);
    if (page.front.supersedes === undefined && inverse.has(page.number))
      lines.push(`supersedes: ${list([...new Set(inverse.get(page.number))].toSorted())}`);
    if (page.front.supersededBy === undefined && page.supersededBy.length > 0)
      lines.push(`supersededBy: ${list(page.supersededBy)}`);
    const next = insertFrontmatterLines(page.text, lines);
    if (next !== page.text) edits.set(page.path, next);
  }
  return { edits, unreadable };
}

/** The retired terms of the register text: `{ label, pattern, ruling }`. */
export function readTerms(text) {
  return (parse(text) ?? []).map((term) => ({
    label: String(term.label),
    pattern: new RegExp(term.pattern, String(term.flags ?? "").replaceAll(/[gy]/g, "")),
    ruling: String(term.ruling).trim().replaceAll(/\s+/g, " "),
  }));
}

/** Words wrapped to `width` columns, every line after the first indented by `indent`. */
function wrap(words, width, indent) {
  const lines = [];
  let line = "";
  for (const word of words.split(" ")) {
    if (line !== "" && `${line} ${word}`.length > width) {
      lines.push(line);
      line = "";
    }
    line = line === "" ? `${indent}${word}` : `${line} ${word}`;
  }
  return [...lines, line].join("\n");
}

/**
 * The standard ruling note for a page, or undefined when it needs none (not Accepted, a note already, no retired term).
 *
 * @param {string} text - the page.
 * @param {readonly { label: string, pattern: RegExp, ruling: string }[]} terms - the retired terms.
 * @param {string} date - the ruling note's date, `YYYY-MM-DD`.
 */
export function rulingNoteFor(text, terms, date) {
  const front = frontmatterOf(text);
  const status =
    typeof front.status === "string"
      ? front.status
      : statusOfDescription(front.description)?.status;
  if (status !== "accepted" || RULING_NOTE.test(text)) return undefined;
  const hits = terms.filter(({ pattern }) => pattern.test(text));
  if (hits.length === 0) return undefined;
  const body = `**Ruling note ${date}.** ${hits.map(({ ruling }) => ruling).join(" ")}`;
  return `<Note>\n${wrap(body, 100, "  ")}\n</Note>`;
}

/**
 * The text with the note after the page's first `{/* ... *\/}` comment (its file contract), or right after the
 * frontmatter when the page has none near the top.
 */
export function insertRulingNote(text, note) {
  const front = FRONTMATTER.exec(text);
  if (!front) return text;
  const lines = text.split("\n");
  const start = front[0].split("\n").length;
  let end = start - 1;
  const open = lines.findIndex((line, at) => at >= start && line.startsWith("{/*"));
  if (open !== -1 && open <= start + 3) {
    end = open;
    while (end < lines.length && !/\*\/\}\s*$/.test(lines[end])) end += 1;
  }
  const rest = lines.slice(end + 1);
  return [...lines.slice(0, end + 1), "", note, ...(rest[0] === "" ? rest : ["", ...rest])].join(
    "\n",
  );
}

/** The ADR pages under `root`: `{ path, number, text }`. */
function readPages(root) {
  return readdirSync(join(root, ADR_DIR))
    .filter((name) => PAGE.test(name))
    .toSorted()
    .map((name) => {
      const path = `${ADR_DIR}/${name}`;
      return { path, number: PAGE.exec(name)[1], text: readFileSync(join(root, path), "utf8") };
    });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes("--write");
  const rulings = args.includes("--rulings");
  const at = args.indexOf("--date");
  const date = at === -1 ? new Date().toISOString().slice(0, 10) : args[at + 1];
  const root = join(import.meta.dirname, "..", "..");
  const pages = readPages(root);
  const edits = new Map();
  if (rulings) {
    const terms = readTerms(readFileSync(join(root, TERMS_PATH), "utf8"));
    for (const page of pages) {
      const note = rulingNoteFor(page.text, terms, date);
      if (note !== undefined) edits.set(page.path, insertRulingNote(page.text, note));
    }
  } else {
    const result = backfillFrontmatter(pages);
    for (const [path, text] of result.edits) edits.set(path, text);
    for (const path of result.unreadable)
      process.stderr.write(
        `adr-frontmatter: ${path}: the description opens with no status; skipped\n`,
      );
  }
  for (const [path, text] of edits) if (write) writeFileSync(join(root, path), text);
  process.stdout.write(
    `adr-frontmatter: ${edits.size} page(s) ${write ? "written" : "would change (add --write)"}\n`,
  );
}
