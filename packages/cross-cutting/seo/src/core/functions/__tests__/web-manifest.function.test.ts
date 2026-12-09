/**
 * Stackra file contract:
 * Purpose: unit tests of `webManifest`: the manifest keys in their fixed order with the defaults (`/`, `browser`,
 *          the short name), the optional fields written only when given, and the refusal of a manifest with no icon.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0301; STA-3788.
 */
import { describe, expect, it } from "@stackra/testing";

import { webManifest } from "#core/functions/web-manifest.function";

/** The smallest valid site. */
const SITE = {
  name: "Acme Docs",
  themeColor: "#0B0D0F",
  backgroundColor: "#F5F6F3",
  icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
};

describe("webManifest", () => {
  it("writes the manifest with its defaults", () => {
    const text = webManifest(SITE);
    expect(text.endsWith("}\n")).toBe(true);
    expect(JSON.parse(text)).toEqual({
      name: "Acme Docs",
      short_name: "Acme Docs",
      start_url: "/",
      scope: "/",
      display: "browser",
      theme_color: "#0B0D0F",
      background_color: "#F5F6F3",
      icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
    });
  });

  it("writes the optional fields when given", () => {
    expect(
      JSON.parse(
        webManifest({
          ...SITE,
          shortName: "Acme",
          description: "How Acme works.",
          lang: "en",
          dir: "ltr",
          display: "standalone",
          icons: [{ src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" }],
        }),
      ),
    ).toMatchObject({
      short_name: "Acme",
      description: "How Acme works.",
      lang: "en",
      dir: "ltr",
      display: "standalone",
      icons: [{ purpose: "any" }],
    });
  });

  it("refuses a manifest with no icon", () => {
    expect(() => webManifest({ ...SITE, icons: [] })).toThrow(RangeError);
  });
});
