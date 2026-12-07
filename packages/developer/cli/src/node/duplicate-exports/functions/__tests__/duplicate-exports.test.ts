/**
 * Stackra file contract:
 * Purpose: hold `stackra duplicate-exports` (was `duplicate-exports.mjs`) to its contract: a name declared in two packages' `src/` is a finding naming
 *          both; re-exports, tests, `.d.ts` and `.template.ts` files, one package declaring a value and a type of one name, and members
 *          outside `packages/` do not count; `ALLOWED` and `PENDING` exempt a name; stale allow-list entries are listed;
 *          a `PENDING` entry with no duplicate left is a finding (shrink-only, rule-gap N-6);
 *          the shipped lists keep the copies stackra-224 removed out of them; in an app (`kind` `app`) the core
 *          repository's `ALLOWED` and `PENDING` lists neither exempt nor ratchet, and the advice names no core file
 *          (STA-3462, R4).
 * Boundary: writes fixture workspaces into temp directories; reads nothing of this checkout.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (tests live in tests folders); ADR 0305; stackra-224 (STA-1382).
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { test } from "@stackra/testing";

import { ALLOWED } from "#node/duplicate-exports/constants/allowed.constant";
import { PENDING } from "#node/duplicate-exports/constants/pending.constant";
import { duplicateExportFindings } from "#node/duplicate-exports/functions/duplicate-export-findings.function";
import { duplicateExports } from "#node/duplicate-exports/functions/duplicate-exports.function";
import { staleAllowListEntries } from "#node/duplicate-exports/functions/stale-allow-list-entries.function";

/** A temp workspace: `files` maps a repository path to its text; each member gets a package.json from `members`. */
function workspace(members: Record<string, string>, files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "duplicate-exports-"));
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - apps/*\n  - packages/*/*\n");
  for (const [dir, name] of Object.entries(members)) {
    mkdirSync(join(root, dir), { recursive: true });
    writeFileSync(join(root, dir, "package.json"), JSON.stringify({ name }));
  }
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const MEMBERS = {
  "packages/foundation/support": "@stackra/support",
  "packages/data/documents": "@stackra/documents",
  "packages/experience/experience": "@stackra/experience",
  "apps/web": "@figentra/web",
};

test("a name declared in two packages is a finding naming both", () => {
  const root = workspace(MEMBERS, {
    "packages/foundation/support/src/core/functions/escape-html.function.ts":
      "export function escapeHtml(value: unknown): string {\n  return String(value);\n}\n",
    "packages/data/documents/src/core/functions/escape-html.function.ts":
      "export function escapeHtml(text: string): string {\n  return text;\n}\n",
  });
  assert.deepEqual(duplicateExportFindings(root, {}, {}), [
    {
      dir: "packages/data/documents",
      text:
        "exported name escapeHtml is declared in @stackra/documents (packages/data/documents/src/core/functions/escape-html.function.ts), " +
        "@stackra/support (packages/foundation/support/src/core/functions/escape-html.function.ts): give it one home and import it " +
        "(helpers go to @stackra/support), or add it to ALLOWED in packages/developer/cli/src/node/duplicate-exports/constants/allowed.constant.ts with the reason",
    },
  ]);
});

test("re-exports, tests, declaration files, templates, apps and one package's value and type of one name do not count", () => {
  const root = workspace(MEMBERS, {
    "packages/foundation/support/src/core/functions/escape-html.function.ts":
      "export function escapeHtml(value: unknown): string {\n  return String(value);\n}\n",
    "packages/experience/experience/src/edge/index.ts":
      'export { escapeHtml } from "@stackra/support";\nexport type { Theme } from "#core/types/theme.type";\n',
    "packages/experience/experience/src/edge/functions/__tests__/fake.test.ts":
      "export const escapeHtml = () => '';\n",
    "packages/experience/experience/src/edge/types/globals.d.ts":
      "export declare const escapeHtml: string;\n",
    "apps/web/src/escape-html.ts": "export const escapeHtml = 1;\n",
    "packages/data/documents/src/core/templates/footer.template.ts":
      "export const FOOTER_TEMPLATE = `\nexport function escapeHtml() {}\n`;\n",
    "packages/data/documents/src/core/enums/tone.enum.ts":
      "export const Tone = Enum.of({});\nexport type Tone = Enum.Value<typeof Tone>;\n",
  });
  assert.deepEqual([...duplicateExports(root).keys()], []);
  assert.deepEqual(duplicateExportFindings(root, {}, {}), []);
});

test("every declaration form counts, const enum and abstract class included", () => {
  const forms = [
    "export const enum Kind { A }",
    "export abstract class Kind {}",
    "export interface Kind {}",
    "export declare namespace Kind {}",
    "export async function Kind() {}",
  ];
  for (const form of forms) {
    const root = workspace(MEMBERS, {
      "packages/foundation/support/src/core/a.ts": `${form}\n`,
      "packages/data/documents/src/core/b.ts": "export type Kind = string;\n",
    });
    assert.deepEqual([...duplicateExports(root).keys()], ["Kind"], form);
  }
});

test("ALLOWED and PENDING exempt a name, and stale entries are listed", () => {
  const root = workspace(MEMBERS, {
    "packages/foundation/support/src/core/a.ts": "export const one = 1;\nexport const two = 2;\n",
    "packages/data/documents/src/core/b.ts": "export const one = 1;\nexport const two = 2;\n",
  });
  assert.equal(
    duplicateExportFindings(root, { one: "intended" }, { two: "stackra-225" }).length,
    0,
  );
  assert.equal(duplicateExportFindings(root, { one: "intended" }, {}).length, 1);
  assert.deepEqual(staleAllowListEntries(root, { one: "x", gone: "x" }, { two: "y", old: "y" }), [
    "gone",
    "old",
  ]);
});

test("a PENDING entry whose duplicate is gone is a finding, so the list only shrinks", () => {
  const root = workspace(MEMBERS, {
    "packages/foundation/support/src/core/a.ts": "export const one = 1;\n",
    "packages/data/documents/src/core/b.ts": "export const one = 1;\nexport const solo = 2;\n",
  });
  assert.deepEqual(duplicateExportFindings(root, {}, { one: "stackra-225", solo: "stackra-225" }), [
    {
      dir: "packages/developer/cli",
      text: "PENDING name solo is no longer declared in two packages: delete it from PENDING in pending.constant.ts",
    },
  ]);
  assert.deepEqual(duplicateExportFindings(root, { gone: "intended" }, { one: "stackra-225" }), []);
});

test("in an app the core lists neither exempt a name nor raise a stale PENDING finding", () => {
  const root = workspace(
    { "packages/data/billing": "@acme/billing", "packages/data/orders": "@acme/orders" },
    {
      "packages/data/billing/src/core/a.ts": "export const money = 1;\n",
      "packages/data/orders/src/core/b.ts": "export const money = 1;\n",
    },
  );
  // A name the core lists exempt is still the app's own duplicate, and a core-only PENDING name raises nothing.
  assert.deepEqual(
    duplicateExportFindings(root, { money: "intended" }, { money: "x", gone: "y" }, "app"),
    [
      {
        dir: "packages/data/billing",
        text:
          "exported name money is declared in @acme/billing (packages/data/billing/src/core/a.ts), " +
          "@acme/orders (packages/data/orders/src/core/b.ts): give it one home and import it from there",
      },
    ],
  );
});

test("an app without duplicates is clean even though the shipped PENDING list names core packages", () => {
  const root = workspace(
    { "packages/data/billing": "@acme/billing" },
    {
      "packages/data/billing/src/core/a.ts": "export const money = 1;\n",
    },
  );
  assert.deepEqual(duplicateExportFindings(root, ALLOWED, PENDING, "app"), []);
  // The same tree read as the core repository flags every shipped PENDING name, which is why an app must not.
  assert.equal(
    duplicateExportFindings(root, ALLOWED, PENDING, "core").length,
    Object.keys(PENDING).length,
  );
});

test("the shipped lists never exempt a helper stackra-224 gave one home", () => {
  for (const name of [
    "ageOn",
    "base64url",
    "camelCase",
    "canonicalJson",
    "crc32",
    "decodeBase64",
    "escapeHtml",
    "escapeXml",
    "htmlToText",
    "isRecord",
    "snakeCase",
  ]) {
    assert.equal(Object.hasOwn(ALLOWED, name) || Object.hasOwn(PENDING, name), false, name);
  }
  for (const reason of Object.values(ALLOWED)) assert.ok(reason.length > 20);
});
