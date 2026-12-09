/**
 * Stackra file contract:
 * Purpose: unit tests of `readSiteOrigin` (STA-3788): the production domain of a member's `runway.yaml` as an `https`
 *          origin (a scheme or trailing slash in the domain dropped), and `undefined` for no file, a file that does not
 *          parse, or no production domain.
 * Boundary: test only; writes members under a temporary folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0296; STA-3788.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { readSiteOrigin } from "#node/functions/read-site-origin.function";

/** A member whose runway.yaml holds `text`, or none. */
function member(text?: string): string {
  const root = mkdtempSync(join(tmpdir(), "site-origin-"));
  if (text !== undefined) writeFileSync(join(root, "runway.yaml"), text);
  return root;
}

describe("readSiteOrigin", () => {
  it("reads the production domain as an https origin", () => {
    expect(
      readSiteOrigin(
        member("version: 3\nenvironments:\n  production:\n    domain: docs.acme.test\n"),
      ),
    ).toBe("https://docs.acme.test");
    expect(
      readSiteOrigin(member("environments:\n  production:\n    domain: https://docs.acme.test/\n")),
    ).toBe("https://docs.acme.test");
  });

  it("answers undefined without a file, a parse or a production domain", () => {
    expect(readSiteOrigin(member())).toBeUndefined();
    expect(readSiteOrigin(member("environments: [unclosed"))).toBeUndefined();
    expect(readSiteOrigin(member("environments:\n  dev:\n    port: 3333\n"))).toBeUndefined();
  });
});
