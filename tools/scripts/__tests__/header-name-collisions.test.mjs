/**
 * Stackra file contract:
 * Purpose: no two header-name declarations under `packages/` name the same HTTP header case-insensitively (STA-3968).
 *   HTTP header names are case-insensitive, so `Stackra-Visitor` (the edge Worker's signed client address) and
 *   `stackra-visitor` (the anonymous visitor's token) were one header: a `Headers` object kept only one of the two, and
 *   anonymous callers escaped their rate limits. This ratchet reads every header-name declaration in the tracked and
 *   new source files under `packages/`: a constant whose name holds `HEADER` (`SCOPE_RESPONSE_HEADER = "..."`), a
 *   `headerName` field (`headerName = "..."`), and each entry of a header enum or header-map constant (a file named
 *   `*-header.enum.ts`, `*-headers.enum.ts`, `*-header.constant.ts` or `*-headers.constant.ts`). Two declarations of
 *   one name fail unless `ALLOWED` lists that name with exactly the files that declare it and the reason they agree.
 * Boundary: test only; reads files, writes nothing. Test files, goldens, fixtures and build output are left out. A
 *   value counts as a header name when it is a token of letters, digits and hyphens (1 to 64 characters), so a UI
 *   "header" constant that holds a number or a sentence is not one.
 * Runtime: node (node --test, in `pnpm validate`)
 * Governing contract: ADR 0217 (amendment of 2026-12-09: anonymous callers are limited by address, STA-3968).
 * Secrets: none.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const ROOT = join(import.meta.dirname, "..", "..", "..");

/** Room for the whole listing of files under `packages/` (several MB). */
const MAX_LISTING = 64 * 1024 * 1024;

/** Files that declare no runtime header: tests, goldens, fixtures, build output, declaration files. */
const LEFT_OUT =
  /(__tests__|__golden__|__fixtures__|\/fixtures\/|\.test\.|\.spec\.|\/dist\/|\.d\.ts$)/;

/** A header name: a token of letters, digits and hyphens. */
const HEADER_NAME = /^[A-Za-z][A-Za-z0-9-]{0,63}$/;

/** A file whose object or enum entries are header names. */
const HEADER_FILE = /-headers?\.(?:enum|constant)\.ts$/;

/**
 * Names declared more than once on purpose: the lower-case name, exactly the files that declare it, and why they
 * agree. A new declaration of a listed name fails until it is listed too.
 * @type {ReadonlyArray<{ name: string, files: readonly string[], reason: string }>}
 */
const ALLOWED = [
  {
    name: "idempotency-key",
    files: [
      "packages/application/actions/src/contracts/constants/call-headers.constant.ts",
      "packages/foundation/transport/src/core/constants/transport-headers.constant.ts",
    ],
    reason:
      "one header, one meaning: the client sends it (transport) and the endpoint reads it (actions)",
  },
  {
    name: "stackra-version",
    files: [
      "packages/communication/versioning/src/core/constants/versioning-headers.constant.ts",
      "packages/foundation/transport/src/core/constants/transport-headers.constant.ts",
    ],
    reason: "one header, one meaning: the API version a client asks for and the server reads",
  },
  {
    name: "stackra-visitor",
    files: [
      "packages/foundation/contracts/src/core/constants/legacy-forwarded-client-header.constant.ts",
      "packages/runtime/app/src/core/schemas/visitor-options.schema.ts",
    ],
    reason:
      "STA-3968, one release only: LEGACY_FORWARDED_CLIENT_HEADER is read for a signed address alone, never a " +
      "visitor token; remove this entry with the constant",
  },
];

/**
 * The header-name declarations in one file's text.
 * @param {string} path the file's path, which says whether its entries are header names
 * @param {string} text the file's text
 * @returns {Array<{ name: string, spelled: string, where: string }>} each declaration, its name lower case
 */
function declarationsOf(path, text) {
  const found = [];
  const add = (identifier, value, index) => {
    if (!HEADER_NAME.test(value)) return;
    const line = text.slice(0, index).split("\n").length;
    found.push({
      name: value.toLowerCase(),
      spelled: value,
      where: `${path}:${line} (${identifier})`,
    });
  };
  for (const match of text.matchAll(/\bconst ([A-Z0-9_]*HEADER(?:_[A-Z0-9]+)*)\s*=\s*"([^"]+)"/g))
    add(match[1], match[2], match.index);
  for (const match of text.matchAll(/\b(headerName|[a-z][A-Za-z0-9]*HeaderName)\s*=\s*"([^"]+)"/g))
    add(match[1], match[2], match.index);
  if (HEADER_FILE.test(path))
    for (const match of text.matchAll(/^\s+([A-Za-z][A-Za-z0-9]*): "([^"]+)",?$/gm))
      add(match[1], match[2], match.index);
  return found;
}

/**
 * The names declared more than once that `allowed` does not cover, each with its declarations.
 * @param {ReadonlyArray<{ name: string, spelled: string, where: string }>} declarations
 * @param {typeof ALLOWED} allowed
 * @returns {string[]} one line per colliding name
 */
function collisionsOf(declarations, allowed) {
  const byName = new Map();
  for (const declaration of declarations)
    byName.set(declaration.name, [...(byName.get(declaration.name) ?? []), declaration]);
  const lines = [];
  for (const [name, group] of byName) {
    if (group.length < 2) continue;
    const files = [...new Set(group.map((one) => one.where.replace(/:\d+ \(.*$/, "")))].sort();
    const entry = allowed.find((one) => one.name === name);
    if (entry !== undefined && JSON.stringify([...entry.files].sort()) === JSON.stringify(files))
      continue;
    lines.push(`${name}: ${group.map((one) => `${one.spelled} at ${one.where}`).join("; ")}`);
  }
  return lines;
}

test("declarationsOf reads header constants, headerName fields and header-file entries", () => {
  const constant = 'export const SCOPE_RESPONSE_HEADER = "Stackra-Scope";';
  assert.deepEqual(
    declarationsOf("packages/x/src/a.constant.ts", constant).map((one) => one.name),
    ["stackra-scope"],
  );
  const field = '  headerName = "stackra-visitor";';
  assert.deepEqual(
    declarationsOf("packages/x/src/visitor-options.schema.ts", field).map((one) => one.name),
    ["stackra-visitor"],
  );
  const entries =
    'export const CALL_HEADERS = {\n  idempotencyKey: "Idempotency-Key",\n} as const;';
  assert.deepEqual(
    declarationsOf("packages/x/src/call-headers.constant.ts", entries).map((one) => one.name),
    ["idempotency-key"],
  );
  // the same entries outside a header file, and a value that is no header name, are not declarations
  assert.deepEqual(declarationsOf("packages/x/src/labels.constant.ts", entries), []);
  assert.deepEqual(declarationsOf("packages/x/src/a.ts", 'const PAGE_HEADER = "Two words";'), []);
});

test("collisionsOf finds two spellings of one header, and passes an allowed pair", () => {
  const declarations = [
    ...declarationsOf("packages/a/visitor.schema.ts", '  headerName = "stackra-visitor";'),
    ...declarationsOf("packages/b/facts.constant.ts", 'const ADDRESS_HEADER = "Stackra-Visitor";'),
  ];
  assert.equal(collisionsOf(declarations, []).length, 1);
  assert.match(collisionsOf(declarations, [])[0], /^stackra-visitor: /);
  const allowed = [
    {
      name: "stackra-visitor",
      files: ["packages/a/visitor.schema.ts", "packages/b/facts.constant.ts"],
      reason: "test",
    },
  ];
  assert.deepEqual(collisionsOf(declarations, allowed), []);
  // a third declaration of an allowed name fails until it is listed
  const third = declarationsOf(
    "packages/c/more.constant.ts",
    'const OTHER_HEADER = "STACKRA-VISITOR";',
  );
  assert.equal(collisionsOf([...declarations, ...third], allowed).length, 1);
});

test("no two header-name declarations under packages/ collide case-insensitively", () => {
  const files = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "packages"],
    { cwd: ROOT, encoding: "utf8", maxBuffer: MAX_LISTING },
  )
    .split("\0")
    .filter((path) => path.endsWith(".ts") && !LEFT_OUT.test(path));
  const declarations = [];
  for (const path of new Set(files)) {
    let text;
    try {
      text = readFileSync(join(ROOT, path), "utf8");
    } catch {
      // listed but deleted in the working tree
      continue;
    }
    declarations.push(...declarationsOf(path, text));
  }
  assert.ok(declarations.length > 10, "the scan found the known header declarations");
  assert.deepEqual(
    collisionsOf(declarations, ALLOWED),
    [],
    "two declarations name one HTTP header (names are case-insensitive): rename one, or list both in ALLOWED with why they agree",
  );
});
