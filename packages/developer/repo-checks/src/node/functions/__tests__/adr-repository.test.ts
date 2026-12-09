/**
 * Stackra file contract:
 * Purpose: holds this repository's own ADR pages, index, register and user docs to the ADR rules (STA-3943, STA-3945,
 *          STA-3947): every ADR page states a consistent `status`, `supersedes` and `supersededBy`; no Accepted ADR names
 *          a retired term without a ruling note; no user-doc page names one as if it were in force; and the index and the
 *          register still agree with the pages. The same checks run in `stackra check` (config phase); this test fails
 *          earlier, in the package's own run, with the finding text.
 * Boundary: reads the committed docs under `apps/docs`; writes nothing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0547; STA-3943; STA-3945; STA-3947; ADR 0022 (test placement).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { checkAdrFrontmatter } from "#node/functions/check-adr-frontmatter.function";
import { checkAdrIndex } from "#node/functions/check-adr-index.function";
import { checkRetiredTerms } from "#node/functions/check-retired-terms.function";
import type { TextFile } from "#node/types/text-file.type";

const ROOT = join(import.meta.dirname, "../../../../../../..");
const DOCS = join(ROOT, "apps/docs/src/docs");

/** Every docs page under `dir`, as repository-relative path and text. */
function pages(dir: string): TextFile[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry): TextFile[] => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return pages(full);
    if (!/\.mdx?$/.test(entry.name)) return [];
    return [{ path: relative(ROOT, full).replaceAll("\\", "/"), text: readFileSync(full, "utf8") }];
  });
}

const FILES = pages(DOCS);
const read = (path: string): string => readFileSync(join(ROOT, path), "utf8");

describe("this repository's ADRs and docs", () => {
  it("state a consistent status, supersession and retired-term ruling", () => {
    expect(checkAdrFrontmatter(FILES)).toEqual([]);
    expect(checkRetiredTerms(FILES, read("apps/docs/adr/retired-terms.yaml"))).toEqual([]);
  });

  it("keep the index and the register in step with the pages", () => {
    const index = read("apps/docs/src/docs/adr/index.mdx");
    expect(checkAdrIndex(FILES, index, read("apps/docs/adr/numbers.yaml"))).toEqual([]);
  });
});
