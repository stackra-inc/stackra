/**
 * Stackra file contract:
 * Purpose: every hand-written `@deprecated` TSDoc tag states its terms the way `@Deprecated` does (ADR 0131 decision 4,
 *   amendment 2026-12-09, STA-3928): the release it was deprecated in (`Since 0.37.0.`), what to use instead
 *   (`Use …` or `No replacement.`) and the release that removes it (`Removed in 0.38.0.`). The removal keeps the
 *   window of ADR 0136 decision 4 and ADR 0177 decision 6 (before 1.0.0 the next minor release at the earliest, from
 *   1.0.0 the next major), and a tag whose package has reached its removal release fails: the release that reaches
 *   it removes the API (Deprecation policy, "When the sunset comes").
 * Boundary: test only; reads the tracked TypeScript and JavaScript sources under packages, apps, services, templates
 *   and tools, never a test, a fixture, a build output or generated code (gen writes its client `@deprecated` lines
 *   from the `@Deprecated` terms it already checks). `@Deprecated` and a trait's `deprecated` option are checked by
 *   `deprecationProblem` in @stackra/contracts at import and gen time, not here. `@Renamed(old)` is a rename record
 *   (ADR 0294), not a deprecation, and carries no window.
 * Runtime: node (node --test, in `pnpm validate`)
 * Governing contract: ADR 0131 (decision 4, amendment 2026-12-09); ADR 0136 (decision 4); ADR 0177 (decision 6);
 *   STA-3928.
 * Secrets: none.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";

const ROOT = join(import.meta.dirname, "..", "..", "..");

/** A release version as the tags write it: `0.37.0`, `1.4.0`. */
const SEMVER = String.raw`(\d+)\.(\d+)\.(\d+)`;
/** `Since 0.37.0` (any case), the release the deprecation ships in. */
const SINCE = new RegExp(String.raw`\bsince ${SEMVER}\b`, "i");
/** `Removed in 0.38.0` (any case), the release that deletes the API. */
const REMOVED = new RegExp(String.raw`\bremoved in ${SEMVER}\b`, "i");
/** What to use instead: a `Use …` sentence, or `No replacement` said outright. */
const REPLACEMENT = /(?:^|[.;:]\s*|\s)(?:use\s+\S|no replacement\b)/i;

/**
 * The text of every `@deprecated` tag in a source file, with the line it starts on. A tag runs from `@deprecated` to
 * the next block tag line (`@param`, `@example`, …) or the end of its comment.
 * @param {string} source the file's text
 * @returns {{ line: number, text: string }[]}
 */
function deprecationTags(source) {
  const lines = source.split("\n");
  const tags = [];
  for (let i = 0; i < lines.length; i++) {
    const start = /^\s*(?:\/\*\*|\*)\s*@deprecated\b(.*)$/.exec(lines[i]);
    if (!start) continue;
    const parts = [start[1]];
    let closed = start[1].includes("*/");
    for (let j = i + 1; !closed && j < lines.length; j++) {
      const next = /^\s*\*(?!\/)\s?(.*)$/.exec(lines[j]);
      if (!next || next[1].trimStart().startsWith("@")) break;
      parts.push(next[1]);
      closed = next[1].includes("*/");
    }
    const text = parts
      .join(" ")
      .replace(/\*\/.*$/, "")
      .replaceAll(/\s+/g, " ")
      .trim();
    tags.push({ line: i + 1, text });
  }
  return tags;
}

/**
 * What is wrong with one tag's terms, or nothing.
 * @param {string} text the tag's text, after `@deprecated`
 * @param {string | undefined} version the version of the package the file belongs to, when it has one
 * @returns {string[]} one sentence per problem
 */
function deprecationTagProblems(text, version) {
  const problems = [];
  const since = SINCE.exec(text);
  const removed = REMOVED.exec(text);
  if (!since) problems.push("names no release it was deprecated in (`Since 0.37.0.`)");
  if (!REPLACEMENT.test(text)) problems.push("names no replacement (`Use …` or `No replacement.`)");
  if (!removed) problems.push("names no removal release (`Removed in 0.38.0.`)");
  if (since && removed) {
    const [s, r] = [since, removed].map((m) => m.slice(1, 4).map(Number));
    // ADR 0136 decision 4 / ADR 0177 decision 6: before 1.0.0 one minor release, from 1.0.0 one major release.
    const ok = s[0] === 0 ? r[0] > 0 || r[1] > s[1] : r[0] > s[0];
    if (!ok)
      problems.push(`removal ${removed.slice(1, 4).join(".")} is inside the deprecation window`);
  }
  if (removed && version) {
    const r = removed.slice(1, 4).map(Number);
    const v = version.split("-")[0].split(".").map(Number);
    const reached =
      v[0] > r[0] || (v[0] === r[0] && (v[1] > r[1] || (v[1] === r[1] && v[2] >= r[2])));
    if (reached)
      problems.push(
        `the package is at ${version}, past its removal: delete the API in this release`,
      );
  }
  return problems;
}

/** The version of the nearest package.json above a tracked file, when it has one. */
function packageVersion(file) {
  for (
    let dir = dirname(join(ROOT, file));
    dir.startsWith(ROOT) && dir !== ROOT;
    dir = dirname(dir)
  ) {
    const manifest = join(dir, "package.json");
    if (existsSync(manifest)) return JSON.parse(readFileSync(manifest, "utf8")).version;
  }
  return undefined;
}

test("deprecationTags reads a single-line and a multi-line tag up to the next block tag", () => {
  assert.deepEqual(
    deprecationTags(
      "/** @deprecated Since 0.1.0. Use b. Removed in 0.2.0. */\nexport const a = 1;",
    ),
    [{ line: 1, text: "Since 0.1.0. Use b. Removed in 0.2.0." }],
  );
  const block = [
    "/**",
    " * The old one.",
    " *",
    " * @deprecated Since 0.37.0. Use `width`:",
    " * `sm` is `narrow`.",
    " * @example x",
    " */",
  ];
  assert.deepEqual(deprecationTags(block.join("\n")), [
    { line: 4, text: "Since 0.37.0. Use `width`: `sm` is `narrow`." },
  ]);
  // A mention inside prose or a template string is not a tag.
  assert.deepEqual(
    deprecationTags(" * carries a `@deprecated` TSDoc line\nconst s = `/** @deprecated ${x} */`;"),
    [],
  );
});

test("deprecationTagProblems wants the since, replacement and removal terms, inside the window, before removal", () => {
  assert.deepEqual(
    deprecationTagProblems("Since 0.37.0. Use `width`. Removed in 0.38.0.", "0.36.1"),
    [],
  );
  assert.deepEqual(
    deprecationTagProblems("Since 1.4.0. No replacement. Removed in 2.0.0.", "1.9.0"),
    [],
  );
  assert.deepEqual(
    deprecationTagProblems("Use `useHaptic()`; this alias goes once the apps call it.", "0.36.1"),
    [
      "names no release it was deprecated in (`Since 0.37.0.`)",
      "names no removal release (`Removed in 0.38.0.`)",
    ],
  );
  assert.deepEqual(deprecationTagProblems("Since 0.37.0. Removed in 0.38.0.", undefined), [
    "names no replacement (`Use …` or `No replacement.`)",
  ]);
  assert.deepEqual(deprecationTagProblems("Since 0.37.0. Use b. Removed in 0.37.4.", undefined), [
    "removal 0.37.4 is inside the deprecation window",
  ]);
  assert.deepEqual(deprecationTagProblems("Since 1.4.0. Use b. Removed in 1.9.0.", undefined), [
    "removal 1.9.0 is inside the deprecation window",
  ]);
  assert.deepEqual(deprecationTagProblems("Since 0.37.0. Use b. Removed in 0.38.0.", "0.38.0"), [
    "the package is at 0.38.0, past its removal: delete the API in this release",
  ]);
});

test("every hand-written @deprecated tag names since, replacement and removal (STA-3928)", () => {
  const files = execFileSync(
    "git",
    ["ls-files", "--", "packages", "apps", "services", "templates", "tools"],
    { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  )
    .split("\n")
    .filter((f) => /\.(?:[cm]?[jt]s|tsx|jsx)$/.test(f))
    .filter(
      (f) => !/(?:^|\/)(?:__tests__|__fixtures__|fixtures|node_modules|dist|\.stackra)\//.test(f),
    )
    .filter((f) => !/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(f) && !/\.gen\.[cm]?[jt]s$/.test(f));
  const failures = [];
  for (const file of files) {
    const source = readFileSync(join(ROOT, file), "utf8");
    if (!source.includes("@deprecated")) continue;
    const version = packageVersion(file);
    for (const { line, text } of deprecationTags(source))
      for (const problem of deprecationTagProblems(text, version))
        failures.push(`${file}:${line}: ${problem}`);
  }
  assert.deepEqual(
    failures,
    [],
    "write each tag as `@deprecated Since <release>. Use <replacement> (or No replacement). Removed in <release>.`" +
      " (ADR 0131 decision 4, amendment 2026-12-09)",
  );
});
