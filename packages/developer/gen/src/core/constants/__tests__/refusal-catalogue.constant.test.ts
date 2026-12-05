/**
 * Stackra file contract:
 * Purpose: guards of `REFUSAL_CATALOGUE`, gen's one source of truth for its refusal codes (STA-3294 question 8): every
 *          entry is complete and safe to render (one-line summary, cause, fix, no MDX syntax, no runtime vendor name);
 *          its staged codes are exactly `STAGED_REFUSAL_CODES`; and a grep of gen's non-test source finds no inline code
 *          outside the catalogue (`code: "…"` properties and the first argument of the local `refuse`/`fail`/`refusal`
 *          helpers), no GenError helper whose `code` parameter is a plain `string`, and no catalogue entry no source
 *          line names (a dead entry).
 * Boundary: test only; reads gen's own source from disk. The type `RefusalCode` is the first guard; this grep catches
 *           a code that slipped past it (a cast, a widened helper).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0231 (snake_case machine codes); ADR 0294 (decision 22);
 *                     STA-340 (the staged refusals); STA-3294 question 8.
 */
import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, it } from "@stackra/testing";

import { REFUSAL_CATALOGUE } from "#core/constants/refusal-catalogue.constant";
import { STAGED_REFUSAL_CODES } from "#core/constants/staged-refusal-codes.constant";

/** gen's `src/` folder. */
const GEN_SRC = new URL("../../../", import.meta.url);

/** A snake_case machine code (ADR 0231). */
const SNAKE = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/;

/** An inline code property: `code: "x"`, or either branch of `code: cond ? "x" : "y"`. */
const CODE_PROPERTY =
  /\bcode:\s*(?:[^,\n?]*\?\s*)?"([a-z][a-z0-9_]*)"(?:\s*:\s*"([a-z][a-z0-9_]*)")?/g;

/** A snake_case literal passed first to a local refusal helper: `refuse("x", …)`, `fail("x", …)`. */
const HELPER_CALL = /\b(?:refuse|refusal|fail)\(\s*"([a-z][a-z0-9]*(?:_[a-z0-9]+)+)"/g;

/** A GenError helper parameter typed as a plain string (it must be `RefusalCode`). */
const WIDE_CODE_PARAMETER = /[(,]\s*code: string\b/;

/** Every quoted snake_case literal. */
const LITERAL = /["'`]([a-z][a-z0-9]*(?:_[a-z0-9]+)+)["'`]/g;

/** gen's non-test TypeScript sources, as `[relative path, text]`; templates (generated text) are left out. */
const sources = (): [string, string][] =>
  readdirSync(GEN_SRC, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts"))
    .filter(
      (file) => !file.split(/[/\\]/).some((part) => part === "__tests__" || part === "templates"),
    )
    .map((file) => [file, readFileSync(new URL(file, GEN_SRC), "utf8")]);

const catalogued = new Set(Object.keys(REFUSAL_CATALOGUE));

describe("REFUSAL_CATALOGUE", () => {
  it("keys every entry by a snake_case code", () => {
    expect([...catalogued].filter((code) => !SNAKE.test(code))).toEqual([]);
  });

  it("gives every entry a one-line summary, a cause and a fix that render safely", () => {
    const problems = Object.entries(REFUSAL_CATALOGUE).flatMap(([code, entry]) => {
      const found: string[] = [];
      if (entry.summary.length > 100 || !entry.summary.endsWith("."))
        found.push(`${code}: the summary is one sentence of at most 100 characters`);
      for (const [field, text] of Object.entries({
        summary: entry.summary,
        cause: entry.cause,
        fix: entry.fix,
      })) {
        if (text.trim() === "") found.push(`${code}: ${field} is empty`);
        if (/[{}<>\n]/.test(text)) found.push(`${code}: ${field} holds MDX syntax or a newline`);
        // Plan item A48: a refusal never names the service runtime's vendor.
        if (/encore/i.test(text)) found.push(`${code}: ${field} names the runtime vendor`);
      }
      return found;
    });
    expect(problems).toEqual([]);
  });

  it("marks exactly the staged refusal codes as staged", () => {
    const staged = Object.entries(REFUSAL_CATALOGUE)
      .filter(([, entry]) => entry.severity === "staged")
      .map(([code]) => code)
      .toSorted();
    expect(staged).toEqual([...STAGED_REFUSAL_CODES].toSorted());
  });
});

describe("refusal codes in gen's source", () => {
  it("finds every inline code property and helper argument in the catalogue", () => {
    const inline = sources().flatMap(([file, text]) =>
      [...text.matchAll(CODE_PROPERTY), ...text.matchAll(HELPER_CALL)]
        .flatMap((match) => [match[1], match[2]])
        .filter((code): code is string => code !== undefined && SNAKE.test(code))
        .filter((code) => !catalogued.has(code))
        .map((code) => `${file}: \`${code}\` is emitted but has no REFUSAL_CATALOGUE entry`),
    );
    expect(inline, "add an entry to refusal-catalogue.constant.ts").toEqual([]);
  });

  it("types every GenError helper's code parameter as RefusalCode", () => {
    const wide = sources()
      .filter(([, text]) => text.includes("GenError") && WIDE_CODE_PARAMETER.test(text))
      .map(([file]) => file);
    expect(wide, "type the `code` parameter as RefusalCode").toEqual([]);
  });

  it("has no catalogue entry that no source line names", () => {
    const named = new Set(
      sources()
        .filter(([file]) => !file.endsWith("refusal-catalogue.constant.ts"))
        .flatMap(([, text]) => [...text.matchAll(LITERAL)].map((match) => match[1] as string)),
    );
    expect([...catalogued].filter((code) => !named.has(code))).toEqual([]);
  });
});
