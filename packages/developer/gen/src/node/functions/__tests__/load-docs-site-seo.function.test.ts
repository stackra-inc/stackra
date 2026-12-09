/**
 * Stackra file contract:
 * Purpose: unit tests of `loadDocsSiteSeo` (STA-3932): it returns `@stackra/seo`'s functions when the package is
 *          installed; with the package missing it throws one error that names the package to add; a missing package
 *          deeper in seo's own tree, or any other failure of the import, passes on unchanged.
 * Boundary: test only; the missing package is an import that fails as Node fails for one.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0003 (amendment of 2026-12-09); STA-3932.
 */
import { describe, expect, it } from "@stackra/testing";

import { loadDocsSiteSeo } from "#node/functions/load-docs-site-seo.function";

/** An import that fails with `error`. */
const failingWith = (error: Error) => () => Promise.reject(error);

/** Node's error for a package that is not installed. */
const notFound = (name: string): Error =>
  Object.assign(
    new Error(`Cannot find package '${name}' imported from /member/node_modules/x.js`),
    {
      code: "ERR_MODULE_NOT_FOUND",
    },
  );

describe("loadDocsSiteSeo", () => {
  it("returns @stackra/seo's functions when the package is installed", async () => {
    const kit = await loadDocsSiteSeo();
    expect(typeof kit.headTags).toBe("function");
    expect(typeof kit.writeSitemap).toBe("function");
  });

  it("says what to add when @stackra/seo is not installed", async () => {
    const cause = notFound("@stackra/seo");
    const rejection = expect(loadDocsSiteSeo(failingWith(cause))).rejects;
    await rejection.toThrow(/optional peer of @stackra\/gen/);
    await rejection.toThrow(/pnpm add -D @stackra\/seo/);
    await rejection.toMatchObject({ cause });
  });

  it("passes on a missing package deeper in seo's tree, which is the package's own fault", async () => {
    const cause = notFound("satori");
    await expect(loadDocsSiteSeo(failingWith(cause))).rejects.toBe(cause);
  });

  it("passes on any other failure of the import", async () => {
    const cause = new Error("Unexpected token");
    await expect(loadDocsSiteSeo(failingWith(cause))).rejects.toBe(cause);
  });
});
