/**
 * Stackra file contract:
 * Purpose: unit tests of `ogCardTree`: the site's accent colours on the root, the default colours for a missing or
 *          non-hex colour, the logo as a base64 SVG data URL, the picture beside the text only for `https:`, the
 *          mirrored rows of a right-to-left site, and a long title cut with an ellipsis; the section line above the
 *          title, the wordmark drawn alone at its own proportions, and the typeface the supplied fonts name, Arabic
 *          first on a right-to-left card (STA-3788).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0301 (decision 7).
 */
import { describe, expect, it } from "@stackra/testing";

import type { OgCard } from "#contracts/types/og-card.type";
import { ogCardTree } from "#core/functions/og-card-tree.function";

/** A site card. */
const CARD: OgCard = {
  template: "site",
  width: 1200,
  height: 630,
  title: "Mugs for every desk",
  siteName: "Acme",
  dir: "ltr",
  brand: { accent: { hexLight: "#D9462B" }, "accent-foreground": { hexLight: "#FFFFFF" } },
  logo: '<svg xmlns="http://www.w3.org/2000/svg"/>',
};

/** Every node of a tree, depth first. */
function nodes(tree: unknown): { type: string; props: Record<string, unknown> }[] {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (tree === null || typeof tree !== "object") return [];
  const node = tree as { type: string; props: Record<string, unknown> };
  return [node, ...nodes(node.props["children"])];
}

/** The style of the root. */
const rootStyle = (card: OgCard) => ogCardTree(card).props["style"] as Record<string, unknown>;

describe("ogCardTree", () => {
  it("paints the site's accent colours", () => {
    expect(rootStyle(CARD)).toMatchObject({
      backgroundColor: "#D9462B",
      color: "#FFFFFF",
      flexDirection: "row",
    });
  });

  it("falls back to the default colours for a missing or non-hex colour", () => {
    const style = rootStyle({ ...CARD, brand: { accent: { hexLight: "oklch(60% 0.2 30)" } } });
    expect(style).toMatchObject({ backgroundColor: "#111827", color: "#FFFFFF" });
  });

  it("embeds the logo as a base64 SVG data URL", () => {
    const logo = nodes(ogCardTree(CARD)).find((node) => node.type === "img");
    const src = String(logo?.props["src"]);
    expect(src.startsWith("data:image/svg+xml;base64,")).toBe(true);
    expect(atob(src.slice("data:image/svg+xml;base64,".length))).toBe(CARD.logo);
  });

  it("leaves out an empty logo", () => {
    expect(nodes(ogCardTree({ ...CARD, logo: "" })).some((node) => node.type === "img")).toBe(
      false,
    );
  });

  it("shows an https picture beside the text and drops any other", () => {
    const withPicture = nodes(
      ogCardTree({ ...CARD, template: "product", image: "https://cdn.acme.test/mug.jpg" }),
    );
    expect(withPicture.some((node) => node.props["src"] === "https://cdn.acme.test/mug.jpg")).toBe(
      true,
    );
    const insecure = nodes(ogCardTree({ ...CARD, image: "http://cdn.acme.test/mug.jpg" }));
    expect(insecure.some((node) => node.props["src"] === "http://cdn.acme.test/mug.jpg")).toBe(
      false,
    );
  });

  it("mirrors the rows of a right-to-left site", () => {
    expect(rootStyle({ ...CARD, dir: "rtl" })).toMatchObject({ flexDirection: "row-reverse" });
  });

  it("cuts a title above 200 characters", () => {
    const texts = nodes(ogCardTree({ ...CARD, title: "a".repeat(300) })).map(
      (node) => node.props["children"],
    );
    const title = texts.find((child) => typeof child === "string" && child.startsWith("aaa"));
    expect(title).toHaveLength(200);
    expect(String(title).endsWith("…")).toBe(true);
  });

  it("shows the section above the title, cut at 80 characters", () => {
    const texts = nodes(ogCardTree({ ...CARD, section: "Get started" })).map(
      (node) => node.props["children"],
    );
    expect(texts.indexOf("Get started")).toBeGreaterThan(-1);
    expect(texts.indexOf("Get started")).toBeLessThan(texts.indexOf(CARD.title));
    const long = nodes(ogCardTree({ ...CARD, section: "s".repeat(100) })).find(
      (node) =>
        typeof node.props["children"] === "string" &&
        String(node.props["children"]).startsWith("sss"),
    );
    expect(String(long?.props["children"])).toHaveLength(80);
  });

  it("draws the wordmark alone, at its own proportions", () => {
    const wordmark = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 100"/>';
    const tree = nodes(ogCardTree({ ...CARD, wordmark }));
    const images = tree.filter((node) => node.type === "img");
    expect(images).toHaveLength(1);
    expect(images[0]?.props["width"]).toBe(224);
    expect(images[0]?.props["height"]).toBe(56);
    expect(tree.some((node) => node.props["children"] === CARD.siteName)).toBe(false);
  });

  it("sets the text in the supplied typeface, Arabic first on a right-to-left card", () => {
    const typeface = { latin: "Geist", arabic: "IBM Plex Sans Arabic" };
    expect(rootStyle({ ...CARD, typeface })).toMatchObject({
      fontFamily: "Geist, IBM Plex Sans Arabic",
    });
    expect(rootStyle({ ...CARD, typeface, dir: "rtl" })).toMatchObject({
      fontFamily: "IBM Plex Sans Arabic, Geist",
    });
    expect(rootStyle(CARD)).toMatchObject({ fontFamily: "Inter, Noto Sans Arabic" });
  });

  it("lays right-to-left text out from the right, each Arabic word apart and Latin words together", () => {
    const tree = nodes(
      ogCardTree({
        ...CARD,
        dir: "rtl",
        title: "نظام التصميم في Stackra UI",
        section: "The framework",
      }),
    );
    const rows = tree.filter(
      (node) =>
        (node.props["style"] as Record<string, unknown>)["flexDirection"] === "row-reverse" &&
        (node.props["style"] as Record<string, unknown>)["flexWrap"] === "wrap",
    );
    const items = rows.map((row) =>
      (row.props["children"] as { props: { children: string } }[]).map(
        (child) => child.props.children,
      ),
    );
    expect(items).toEqual([["The framework"], ["نظام", "التصميم", "في", "Stackra UI"]]);
  });
});
