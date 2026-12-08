/**
 * Stackra file contract:
 * Purpose: proves `LandingPage` draws the path's document (the edge's for the path it was served at, else a bundle's
 *          seed page), the home sections on `/` only, the not-found state in the visitor's language (Arabic included)
 *          when a path has neither, and that a document which fails to render leaves its notice on its own page only:
 *          after navigating to another path, that path's document draws again.
 * Boundary: renders the page in a memory router (jsdom) with the design system from the real `@stackra/ui`; the
 *           experience renderer is replaced by a stand-in that draws a document's `text` and throws for a document
 *           marked `broken`, so the test needs no block registry or container.
 * Runtime: browser (vitest, jsdom)
 * Governing contract: ADR 0440 (decisions 3, 4 and 5); ADR 0436 (amendment of 2026-12-08, STA-3668); ADR 0268 (R15);
 *                     ADR 0022 (test placement).
 */
import { DesignSystemProvider } from "@stackra/ui/react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LANDING_MESSAGES } from "#src/constants/landing-messages.constant";
import type { LandingMessages } from "#src/types/landing-messages.type";

import type { LandingPageProps } from "../landing-page.props";
import { LandingPage } from "../landing-page";

// The stand-in renderer: a document `{ text }` draws its text, a document `{ broken: true }` throws while rendering.
vi.mock("@stackra/experience/react", () => ({
  DocumentRenderer: ({ document }: { readonly document: { text?: string; broken?: boolean } }) => {
    if (document.broken === true) throw new Error("refused document");
    return <p>{document.text}</p>;
  },
}));

// jsdom has no matchMedia; the design-system components read the reduced-motion media query.
beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  // The boundary reports a refused document to the developer console; keep the test output quiet.
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// The chrome's words for each language the test draws; the constant is the source, so a renamed word fails here.
const EN = LANDING_MESSAGES["en"] as LandingMessages;
const AR = LANDING_MESSAGES["ar"] as LandingMessages;

const BASE: LandingPageProps = {
  edge: { servedPath: "/", document: null },
  pages: { "/": { text: "seed home" }, "/about": { text: "seed about" } },
  sections: [{ key: "hero", order: 1, element: <p>hero section</p> }],
  messages: EN,
};

/**
 * Renders the page at `path` inside the design-system provider, as `LandingLayout` wraps it, every path routed to
 * it, and returns the router for navigation.
 */
function show(props: LandingPageProps, path: string) {
  const router = createMemoryRouter([{ path: "*", element: <LandingPage {...props} /> }], {
    initialEntries: [path],
  });
  render(
    <DesignSystemProvider defaultColorScheme="system" defaultLocale="en">
      <RouterProvider router={router} />
    </DesignSystemProvider>,
  );
  return router;
}

describe("LandingPage", () => {
  it("draws the seed page and the home sections on /", () => {
    show(BASE, "/");
    expect(screen.getByText("seed home")).toBeTruthy();
    expect(screen.getByText("hero section")).toBeTruthy();
  });

  it("draws a seed page without the home sections on another path", () => {
    show(BASE, "/About/");
    expect(screen.getByText("seed about")).toBeTruthy();
    expect(screen.queryByText("hero section")).toBeNull();
  });

  it("prefers the edge's document on the path it was served at", () => {
    show({ ...BASE, edge: { servedPath: "/about", document: { text: "edge about" } } }, "/about");
    expect(screen.getByText("edge about")).toBeTruthy();
    expect(screen.queryByText("seed about")).toBeNull();
  });

  it("shows the not-found state in Arabic for an Arabic visitor", () => {
    show({ ...BASE, messages: AR }, "/missing");
    expect(screen.getByText(AR.notFoundTitle)).toBeTruthy();
    expect(screen.getByRole("link", { name: AR.home }).getAttribute("href")).toBe("/");
  });

  it("keeps a refused document's notice on its own page", async () => {
    const pages = { ...BASE.pages, "/broken": { broken: true } };
    const router = show({ ...BASE, pages }, "/broken");
    expect(screen.getByText(EN.failedTitle)).toBeTruthy();
    await act(() => router.navigate("/about"));
    expect(screen.getByText("seed about")).toBeTruthy();
    expect(screen.queryByText(EN.failedTitle)).toBeNull();
  });
});
