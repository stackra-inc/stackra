/**
 * Stackra file contract:
 * Purpose: proves the SiteHeader is the banner landmark on AppHeader's transparent variant, with a named `nav` of
 *          the section links, the docs search, the ask-AI and code host links and the app's switchers, every link a
 *          real anchor reachable in order from the keyboard; that it keeps its order in Arabic; that its brand
 *          stays on one line (STA-3103), semibold when it is plain text; and that it draws everything at once at
 *          every motion level.
 * Boundary: unit tier, jsdom, the real @stackra/ui components; matchMedia is a stand-in, and the locale and the
 *           motion level come from `DesignSystemProvider`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0504; STA-2041.
 */
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "@stackra/testing";
import { DesignSystemProvider } from "@stackra/ui/react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { vi } from "vitest";

import { SiteHeader } from "#react/site-header/site-header";

/** jsdom has no matchMedia; the provider and Motion read the system's scheme and motion from it. */
vi.stubGlobal("matchMedia", () => ({
  matches: false,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
}));

const HEADER = (
  <SiteHeader
    brand={<a href="/">Stackra</a>}
    links={[
      { label: "Docs", href: "/docs" },
      { label: "Blocks", href: "/blocks" },
    ]}
    navLabel="Site"
    docsSearch={{ label: "Search docs", href: "/docs/search" }}
    askAi={{ label: "Ask AI", href: "/docs/ask" }}
    githubHref="https://github.com/stackra-inc/stackra"
    localeSwitcher={<button type="button">العربية</button>}
    themeToggle={<button type="button">Theme</button>}
  />
);

/** The names of the header's links and buttons, in document order. */
const stops = () =>
  [...screen.getByRole("banner").querySelectorAll<HTMLElement>("a[href], button")].map(
    (element) => element.textContent,
  );

describe("SiteHeader", () => {
  afterEach(cleanup);

  it("is the banner on the transparent variant, with a named nav of the section links", () => {
    render(HEADER);
    const banner = screen.getByRole("banner");
    expect(banner.getAttribute("data-variant")).toBe("transparent");
    const nav = within(banner).getByRole("navigation", { name: "Site" });
    expect(within(nav).getByRole("link", { name: "Docs" }).getAttribute("href")).toBe("/docs");
    expect(within(nav).getAllByRole("link")).toHaveLength(2);
  });

  it("links the docs search, ask AI and the code host, with GitHub as the default words", () => {
    render(HEADER);
    expect(screen.getByRole("link", { name: "Search docs" }).getAttribute("href")).toBe(
      "/docs/search",
    );
    expect(screen.getByRole("link", { name: "Ask AI" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "GitHub" }).getAttribute("href")).toBe(
      "https://github.com/stackra-inc/stackra",
    );
  });

  it("shows no code-host link when a product's landing leaves githubHref out", () => {
    render(
      <SiteHeader
        brand={<a href="/">Figentra Geo</a>}
        links={[{ label: "Docs", href: "/docs" }]}
        navLabel="Site"
        docsSearch={{ label: "Search docs", href: "/docs/search" }}
      />,
    );
    expect(screen.queryByRole("link", { name: "GitHub" })).toBeNull();
    expect(stops()).toEqual(["Figentra Geo", "Docs", "Search docs"]);
  });

  it("reaches every stop from the keyboard in order: brand, sections, search, links, switchers", () => {
    render(HEADER);
    expect(stops()).toEqual([
      "Stackra",
      "Docs",
      "Blocks",
      "Search docs",
      "Ask AI",
      "GitHub",
      "العربية",
      "Theme",
    ]);
    const search = screen.getByRole("link", { name: "Search docs" });
    search.focus();
    expect(document.activeElement).toBe(search);
  });

  it("keeps a text brand on one line, since a node title may shrink to its narrowest content (STA-3103)", () => {
    render(
      <SiteHeader
        brand={<a href="/">Figentra Geo</a>}
        links={[{ label: "Docs", href: "/docs" }]}
        docsSearch={{ label: "Search docs", href: "/docs/search" }}
      />,
    );
    const wrapper = screen
      .getByRole("link", { name: "Figentra Geo" })
      .closest("[data-slot='site-header-brand']");
    expect(wrapper?.className.split(" ")).toContain("whitespace-nowrap");
  });

  it("keeps a plain string brand semibold, as AppHeader drew a string title before STA-3103", () => {
    render(
      <SiteHeader
        brand="Figentra Geo"
        links={[{ label: "Docs", href: "/docs" }]}
        docsSearch={{ label: "Search docs", href: "/docs/search" }}
      />,
    );
    const classes = screen.getByText("Figentra Geo").className.split(" ");
    expect(classes).toContain("font-semibold");
    expect(classes).toContain("whitespace-nowrap");
  });

  it("leaves the weight of a node brand to the node", () => {
    render(
      <SiteHeader
        brand={<a href="/">Figentra Geo</a>}
        links={[{ label: "Docs", href: "/docs" }]}
        docsSearch={{ label: "Search docs", href: "/docs/search" }}
      />,
    );
    const wrapper = screen
      .getByRole("link", { name: "Figentra Geo" })
      .closest("[data-slot='site-header-brand']");
    expect(wrapper?.className.split(" ")).not.toContain("font-semibold");
  });

  it("keeps the same order in Arabic, where the bar mirrors through its layout", () => {
    render(
      <DesignSystemProvider locale="ar" hasShortcutCheatSheet={false}>
        {HEADER}
      </DesignSystemProvider>,
    );
    expect(document.documentElement.dir).toBe("rtl");
    expect(stops()[0]).toBe("Stackra");
  });

  it("draws everything at once below the full motion level", () => {
    render(
      <DesignSystemProvider motion="none" hasShortcutCheatSheet={false}>
        {HEADER}
      </DesignSystemProvider>,
    );
    expect(stops()).toHaveLength(8);
  });
});
