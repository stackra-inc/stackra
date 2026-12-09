/**
 * Stackra file contract:
 * Purpose: hold `adr-frontmatter.mjs` to its contract: the backfill adds `status`, `supersededBy` (from the description)
 *          and `supersedes` (the inverse) without overwriting a key already written and is idempotent; a page whose
 *          description opens with no status is reported, not guessed; the standard ruling note is written only for an
 *          Accepted ADR that names a retired term and has no note, after the file-contract comment; and the repository's
 *          own register of retired terms reads.
 * Boundary: pure functions, the committed `retired-terms.yaml` and a dry run of the script over this repository (it
 *           finds nothing left to add); nothing is written.
 * Runtime: node
 * Governing contract: ADR 0547; STA-3943; STA-3945; ADR 0022 (tests live in tests folders).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  backfillFrontmatter,
  frontmatterOf,
  insertFrontmatterLines,
  insertRulingNote,
  readTerms,
  rulingNoteFor,
  statusOfDescription,
} from "../adr-frontmatter.mjs";

const ROOT = join(import.meta.dirname, "..", "..", "..");

/** A page with the given description and extra frontmatter lines. */
const page = (number, description, ...extra) => ({
  path: `apps/docs/src/docs/adr/${number}-x.mdx`,
  number,
  text: `---\ntitle: "${number}"\ndescription: "${description}"\n${extra.map((l) => `${l}\n`).join("")}---\n\n{/* Stackra file contract. */}\n\nBody.\n`,
});

test("statusOfDescription reads the leading status and every superseding number", () => {
  assert.deepEqual(statusOfDescription("Accepted, amended by 0286 · 2026-10-22"), {
    status: "accepted",
    by: [],
  });
  assert.deepEqual(statusOfDescription("Superseded by 0510, amended by 0198"), {
    status: "superseded",
    by: ["0510"],
  });
  assert.deepEqual(statusOfDescription("Superseded by 0193, 0200 and 0201"), {
    status: "superseded",
    by: ["0193", "0200", "0201"],
  });
  assert.equal(statusOfDescription("Draft"), undefined);
});

test("backfillFrontmatter adds status, supersededBy and the inverse supersedes", () => {
  const pages = [
    page("0001", "Superseded by 0002 · 2026-10-19"),
    page("0002", "Accepted · 2026-10-20"),
    page("0003", "Proposed · 2026-10-21"),
  ];
  const { edits, unreadable } = backfillFrontmatter(pages);
  assert.deepEqual(unreadable, []);
  assert.deepEqual(frontmatterOf(edits.get(pages[0].path)), {
    title: "0001",
    description: "Superseded by 0002 · 2026-10-19",
    status: "superseded",
    supersededBy: ["0002"],
  });
  assert.deepEqual(frontmatterOf(edits.get(pages[1].path)).supersedes, ["0001"]);
  assert.equal(frontmatterOf(edits.get(pages[1].path)).status, "accepted");
  assert.equal(frontmatterOf(edits.get(pages[2].path)).supersedes, undefined);
  // The body is untouched.
  assert.ok(edits.get(pages[2].path).endsWith("---\n\n{/* Stackra file contract. */}\n\nBody.\n"));
});

test("backfillFrontmatter never overwrites a key and is idempotent", () => {
  const pages = [
    page("0001", "Superseded by 0002 · 2026-10-19", 'supersededBy: ["0002", "0003"]'),
    page("0002", "Accepted · 2026-10-20", 'supersedes: ["0001"]', "status: accepted"),
    page("0003", "Accepted · 2026-10-20", 'supersedes: ["0001"]'),
  ];
  const first = backfillFrontmatter(pages);
  const next = pages.map((p) => ({ ...p, text: first.edits.get(p.path) ?? p.text }));
  assert.deepEqual(frontmatterOf(next[0].text).supersededBy, ["0002", "0003"]);
  assert.equal(first.edits.has(pages[1].path), false);
  assert.equal(backfillFrontmatter(next).edits.size, 0);
});

test("backfillFrontmatter reports a description with no status and leaves the page alone", () => {
  const draft = page("0001", "Draft");
  const result = backfillFrontmatter([draft]);
  assert.deepEqual(result.unreadable, [draft.path]);
  assert.equal(result.edits.size, 0);
});

test("insertFrontmatterLines puts the lines after the description", () => {
  const out = insertFrontmatterLines('---\ntitle: "A"\ndescription: "B"\n---\nx\n', [
    "status: accepted",
  ]);
  assert.equal(out, '---\ntitle: "A"\ndescription: "B"\nstatus: accepted\n---\nx\n');
});

const TERMS = readTerms(
  [
    "- id: ec",
    "  label: Encore Cloud",
    '  pattern: "Encore Cloud"',
    "  ruling: >-",
    "    Encore Cloud is no longer a target.",
    "- id: sg",
    "  label: the spec gate",
    '  pattern: "spec[ -]gate"',
    "  flags: i",
    "  ruling: The spec gate is retired.",
    "",
  ].join("\n"),
);

test("rulingNoteFor writes one note for an Accepted ADR that names retired terms and has none", () => {
  const text = page("0001", "Accepted · 2026-10-19", "status: accepted").text.replace(
    "Body.",
    "We run on Encore Cloud and the Spec Gate.",
  );
  const note = rulingNoteFor(text, TERMS, "2026-12-09");
  assert.equal(
    note,
    "<Note>\n  **Ruling note 2026-12-09.** Encore Cloud is no longer a target. The spec gate is retired.\n</Note>",
  );
  assert.equal(rulingNoteFor(`${text}\nRuling note 2026-12-09.`, TERMS, "2026-12-09"), undefined);
  assert.equal(
    rulingNoteFor(page("0002", "Accepted · 2026-10-19").text, TERMS, "2026-12-09"),
    undefined,
  );
  const superseded = text
    .replace("Accepted ·", "Superseded by 0003 ·")
    .replace("status: accepted", "status: superseded");
  assert.equal(rulingNoteFor(superseded, TERMS, "2026-12-09"), undefined);
});

test("insertRulingNote goes after the file-contract comment, and after the frontmatter without one", () => {
  const note = "<Note>\n  **Ruling note 2026-12-09.** Gone.\n</Note>";
  const withComment = page("0001", "Accepted · 2026-10-19").text;
  assert.ok(insertRulingNote(withComment, note).includes(`*/}\n\n${note}\n\nBody.`));
  const bare = '---\ntitle: "A"\n---\n\nBody.\n';
  assert.equal(insertRulingNote(bare, note), `---\ntitle: "A"\n---\n\n${note}\n\nBody.\n`);
});

test("the committed register of retired terms reads and finds the three families", () => {
  const terms = readTerms(readFileSync(join(ROOT, "apps/docs/adr/retired-terms.yaml"), "utf8"));
  assert.deepEqual(
    terms.map((t) => t.label),
    ["Encore Cloud", "Figentra Flow", "the spec gate"],
  );
  assert.ok(terms[1].pattern.test("run fflow gate"));
  assert.ok(terms[2].pattern.test("the Spec-Gate"));
  assert.equal(terms[0].pattern.test("Encore"), false);
});

test("run over this repository, both modes find nothing left to add (dry run, nothing written)", () => {
  const script = join(ROOT, "tools/scripts/adr-frontmatter.mjs");
  const run = (...args) => execFileSync("node", [script, ...args], { cwd: ROOT, encoding: "utf8" });
  assert.match(run(), /: 0 page\(s\) would change/);
  assert.match(run("--rulings", "--date", "2026-12-09"), /: 0 page\(s\) would change/);
});
