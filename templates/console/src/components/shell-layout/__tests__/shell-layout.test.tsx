/**
 * Stackra file contract:
 * Purpose: proves `ShellLayout` draws the header with the app key and the navigation links in the console preset, no
 *          header or navigation in the portal preset, a notice per failed bundle, the routed page while signed in or
 *          when no bundle filled the sign-in slot, and the slot's page while signed out.
 * Boundary: renders the layout in a memory router (jsdom); the design system is the real `@stackra/ui`.
 * Runtime: browser (vitest, jsdom)
 * Governing contract: ADR 0436 (amendment of 2026-12-04, decisions 3 and 7); ADR 0022 (test placement).
 */
import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ShellLayoutProps } from "../shell-layout.props";
import { ShellLayout } from "../shell-layout";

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

const BASE: ShellLayoutProps = {
  record: {
    product: "acme",
    surface: "console",
    locales: { default: "en", enabled: ["en"] },
    bundles: [],
  },
  nav: [{ label: "Notes", path: "/notes/notes" }],
  session: {},
  failed: [],
};

/** Renders the layout around one page at `/`. */
function show(props: ShellLayoutProps) {
  const router = createMemoryRouter([
    { element: <ShellLayout {...props} />, children: [{ path: "/", element: <p>the page</p> }] },
  ]);
  return render(<RouterProvider router={router} />);
}

describe("ShellLayout", () => {
  it("draws the header, the navigation and the page in the console preset", () => {
    show({ ...BASE, failed: ["https://x.test/broken.js"] });
    expect(screen.getByText("acme")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Notes" }).getAttribute("href")).toBe("/notes/notes");
    expect(screen.getByText("the page")).toBeTruthy();
    expect(screen.getByText("https://x.test/broken.js")).toBeTruthy();
  });

  it("draws neither header nor navigation in the portal preset", () => {
    show({ ...BASE, record: { ...BASE.record, preset: "portal" } });
    expect(screen.queryByText("acme")).toBeNull();
    expect(screen.queryByRole("link", { name: "Notes" })).toBeNull();
    expect(screen.getByText("the page")).toBeTruthy();
  });

  it("shows the sign-in slot only while signed out and filled", () => {
    show({ ...BASE, signIn: <p>sign in</p> });
    expect(screen.getByText("sign in")).toBeTruthy();
    expect(screen.queryByText("the page")).toBeNull();
    cleanup();
    show({ ...BASE, signIn: <p>sign in</p>, session: { token: "t" } });
    expect(screen.getByText("the page")).toBeTruthy();
    cleanup();
    show(BASE);
    expect(screen.getByText("the page")).toBeTruthy();
  });
});
