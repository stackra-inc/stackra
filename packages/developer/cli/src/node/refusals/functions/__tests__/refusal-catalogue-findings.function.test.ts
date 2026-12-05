/**
 * Stackra file contract:
 * Purpose: unit tests of `refusalCatalogueFindings` and `refusalOutputs`: a repository without the gen package has
 *          nothing to check; a missing or stale `refusals.json` or docs page is one finding each that names
 *          `stackra refusals`; freshly written outputs pass; and this checkout's committed catalogue is current, which
 *          is the drift gate `stackra validate --repository` runs.
 * Boundary: test only; writes fixture workspaces into the OS temp directory and reads this checkout's two committed
 *           files.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 question 8 (the published refusal catalogue).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { REFUSAL_OUTPUTS } from "#node/refusals/constants/refusal-outputs.constant";
import { refusalCatalogueFindings } from "#node/refusals/functions/refusal-catalogue-findings.function";
import { refusalOutputs } from "#node/refusals/functions/refusal-outputs.function";

/** This checkout's root: the cli package is `packages/developer/cli`. */
const CHECKOUT = new URL("../../../../../../../../", import.meta.url).pathname;

let root: string;

/** Writes `text` at the repository-relative `path` of the fixture workspace. */
const write = (path: string, text: string): void => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "refusal-catalogue-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe(refusalCatalogueFindings, () => {
  it("checks nothing in a repository without the gen package", () => {
    expect(refusalCatalogueFindings(root)).toEqual([]);
  });

  it("finds each missing output and names the command that writes it", () => {
    write(`${REFUSAL_OUTPUTS.gen}/package.json`, "{}");
    expect(refusalCatalogueFindings(root)).toEqual([
      {
        dir: REFUSAL_OUTPUTS.json,
        text: "is missing: run `stackra refusals` and commit it",
      },
      {
        dir: REFUSAL_OUTPUTS.page,
        text: "is missing: run `stackra refusals` and commit it",
      },
    ]);
  });

  it("passes freshly written outputs and finds a stale one", () => {
    write(`${REFUSAL_OUTPUTS.gen}/package.json`, "{}");
    for (const { path, text } of refusalOutputs()) write(path, text);
    expect(refusalCatalogueFindings(root)).toEqual([]);

    write(REFUSAL_OUTPUTS.page, "hand edited\n");
    expect(refusalCatalogueFindings(root)).toEqual([
      {
        dir: REFUSAL_OUTPUTS.page,
        text: "is out of date with gen's REFUSAL_CATALOGUE: run `stackra refusals` and commit it",
      },
    ]);
  });

  it("finds this checkout's committed catalogue current", () => {
    expect(refusalCatalogueFindings(CHECKOUT)).toEqual([]);
  });
});

describe(refusalOutputs, () => {
  it("writes the JSON inside the gen package and the docs page, each ending in one newline", () => {
    const outputs = refusalOutputs();
    expect(outputs.map((file) => file.path)).toEqual([REFUSAL_OUTPUTS.json, REFUSAL_OUTPUTS.page]);
    expect(JSON.parse(outputs[0]?.text ?? "")).toMatchObject({ package: "@stackra/gen" });
    expect(outputs.every((file) => file.text.endsWith("\n") && !file.text.endsWith("\n\n"))).toBe(
      true,
    );
  });
});
