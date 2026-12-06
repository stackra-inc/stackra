/**
 * Stackra file contract:
 * Purpose: unit tests of `resolveSitePath`, the local docs server's path rules: the home page, a folder's
 *          `index.html` and a flat `.html` file are served with no redirect, an asset is served as named, a trailing
 *          slash redirects to the path without it (query kept), an unknown path, a path that climbs out of the site, a
 *          NUL byte and a malformed escape all answer the 404 page with status 404, and an encoded Arabic segment
 *          decodes to its file.
 * Boundary: test only; the file system is a fixed set of relative paths.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0514 (the docs Worker's asset handling); STA-3392.
 */
import { describe, expect, it } from "@stackra/testing";

import { resolveSitePath } from "../resolve-site-path";

/** The prerendered files these tests pretend the site holds. */
const FILES = new Set([
  "index.html",
  "404.html",
  "adr/0001-monorepo-layout/index.html",
  "ar/index.html",
  "ar/design-system/index.html",
  "llms.html",
  "assets/app-abc123.css",
  "llms.txt",
  "دليل/index.html",
]);

const exists = (file: string): boolean => FILES.has(file);

describe("resolveSitePath", () => {
  it("serves the home page at /", () => {
    expect(resolveSitePath("/", "", exists)).toEqual({
      kind: "file",
      file: "index.html",
      status: 200,
    });
  });

  it("serves a folder's index.html for a path with no trailing slash, without a redirect", () => {
    expect(resolveSitePath("/adr/0001-monorepo-layout", "", exists)).toEqual({
      kind: "file",
      file: "adr/0001-monorepo-layout/index.html",
      status: 200,
    });
    expect(resolveSitePath("/ar", "", exists)).toEqual({
      kind: "file",
      file: "ar/index.html",
      status: 200,
    });
  });

  it("serves a flat .html file for its bare path", () => {
    expect(resolveSitePath("/llms", "", exists)).toEqual({
      kind: "file",
      file: "llms.html",
      status: 200,
    });
  });

  it("serves an asset by its own name", () => {
    expect(resolveSitePath("/assets/app-abc123.css", "", exists)).toEqual({
      kind: "file",
      file: "assets/app-abc123.css",
      status: 200,
    });
    expect(resolveSitePath("/llms.txt", "", exists)).toEqual({
      kind: "file",
      file: "llms.txt",
      status: 200,
    });
  });

  it("redirects a trailing slash to the path without it and keeps the query", () => {
    expect(resolveSitePath("/ar/design-system/", "?q=1", exists)).toEqual({
      kind: "redirect",
      location: "/ar/design-system?q=1",
    });
  });

  it("answers an unknown path with the 404 page and status 404", () => {
    expect(resolveSitePath("/no-such-page", "", exists)).toEqual({
      kind: "file",
      file: "404.html",
      status: 404,
    });
    expect(resolveSitePath("/no-such-page/", "", exists)).toEqual({
      kind: "redirect",
      location: "/no-such-page",
    });
  });

  it("never leaves the site folder", () => {
    const notFound = { kind: "file", file: "404.html", status: 404 };
    expect(resolveSitePath("/../package.json", "", exists)).toEqual(notFound);
    expect(resolveSitePath("/adr/%2e%2e/%2e%2e/package.json", "", exists)).toEqual(notFound);
    expect(resolveSitePath("/./index.html", "", exists)).toEqual(notFound);
  });

  it("answers a NUL byte or a malformed escape with the 404 page", () => {
    const notFound = { kind: "file", file: "404.html", status: 404 };
    expect(resolveSitePath("/index.html%00", "", exists)).toEqual(notFound);
    expect(resolveSitePath("/%E0%A4%A", "", exists)).toEqual(notFound);
  });

  it("decodes an encoded segment to its file", () => {
    expect(resolveSitePath(`/${encodeURIComponent("دليل")}`, "", exists)).toEqual({
      kind: "file",
      file: "دليل/index.html",
      status: 200,
    });
  });
});
