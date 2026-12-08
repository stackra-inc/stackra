/**
 * Stackra file contract:
 * Purpose: proves `LandingLayout` draws the header with the product name and the navigation links in their order (an
 *          in-site path as a router link, an absolute URL as a plain link), names the navigation in the visitor's
 *          language (Arabic included), shows a notice per failed bundle, and renders the routed page under it.
 * Boundary: renders the layout in a memory router (jsdom); the design system is the real `@stackra/ui`.
 * Runtime: browser (vitest, jsdom)
 * Governing contract: ADR 0436 (amendment of 2026-12-08, STA-3668: the stackra/landing line); ADR 0268 (R15: every
 *                     chrome word in English and Arabic); ADR 0022 (test placement).
 */
import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LANDING_MESSAGES } from "#src/constants/landing-messages.constant";
import type { LandingMessages } from "#src/types/landing-messages.type";

import type { LandingLayoutProps } from "../landing-layout.props";
import { LandingLayout } from "../landing-layout";

// jsdom has no matchMedia; the design-system provider reads the reduced-motion and color-scheme media queries.
beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// The chrome's words for each language the test draws; the constant is the source, so a renamed word fails here.
const EN = LANDING_MESSAGES["en"] as LandingMessages;
const AR = LANDING_MESSAGES["ar"] as LandingMessages;

const BASE: LandingLayoutProps = {
  record: {
    product: "acme",
    surface: "landing",
    locales: { default: "en", enabled: ["en", "ar"] },
    bundles: [],
  },
  // Out of order on purpose: the header sorts by `order`.
  nav: [
    { label: "Docs", href: "https://docs.acme.test", order: 2 },
    { label: "Pricing", href: "/pricing", order: 1 },
  ],
  failed: [],
  messages: EN,
};

/** Renders the layout around one page at `/`. */
function show(props: LandingLayoutProps) {
  const router = createMemoryRouter([
    { element: <LandingLayout {...props} />, children: [{ path: "/", element: <p>the page</p> }] },
  ]);
  return render(<RouterProvider router={router} />);
}

describe("LandingLayout", () => {
  it("draws the product name, the links in their order and the page", () => {
    show(BASE);
    expect(screen.getByText("acme")).toBeTruthy();
    const nav = screen.getByRole("navigation", { name: EN.navigation });
    const links = Array.from(nav.querySelectorAll("a"), (a) => a.textContent);
    expect(links).toEqual(["Pricing", "Docs"]);
    expect(screen.getByRole("link", { name: "Pricing" }).getAttribute("href")).toBe("/pricing");
    expect(screen.getByRole("link", { name: "Docs" }).getAttribute("href")).toBe(
      "https://docs.acme.test",
    );
    expect(screen.getByText("the page")).toBeTruthy();
  });

  it("names the navigation in Arabic for an Arabic visitor", () => {
    show({
      ...BASE,
      record: { ...BASE.record, locales: { default: "ar", enabled: ["ar"] } },
      messages: AR,
    });
    expect(screen.getByRole("navigation", { name: AR.navigation })).toBeTruthy();
  });

  it("shows a notice per failed bundle and still renders the page", () => {
    show({ ...BASE, failed: ["https://x.test/broken.js"] });
    expect(screen.getByText("https://x.test/broken.js")).toBeTruthy();
    expect(screen.getByText("the page")).toBeTruthy();
  });

  it("draws no navigation when the bundles hand no links", () => {
    show({ ...BASE, nav: [] });
    expect(screen.queryByRole("navigation", { name: EN.navigation })).toBeNull();
    expect(screen.getByText("the page")).toBeTruthy();
  });
});
