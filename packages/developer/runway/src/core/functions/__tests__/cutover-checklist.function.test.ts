/**
 * Stackra file contract:
 * Purpose: unit tests of `cutoverChecklist` and `renderCutoverChecklist` (STA-3688): an app with two sign-in
 *          providers and two webhooks gets each callback and webhook once with its old URL, new URL and console;
 *          Google adds its JavaScript origin; a redirect URI on another host is left out; Stripe adds the portal
 *          return link and says to edit the endpoint in place; the fixed steps (prep first, DNS early, Turnstile, the
 *          state_not_found check, CSP in open tabs) are always there; a bad or equal host is refused.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3688.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { cutoverChecklist } from "#core/functions/cutover-checklist.function";
import { renderCutoverChecklist } from "#core/functions/render-cutover-checklist.function";
import type { CutoverSources } from "#core/types/cutover-sources.type";

/** Two providers and two webhooks, as the Tanel app declares them, plus the seed's URIs. */
const SOURCES: CutoverSources = {
  oauth: [
    { provider: "github", callbackPath: "/auth/callback/github" },
    { provider: "google", callbackPath: "/auth/callback/google" },
  ],
  redirectUris: [
    { app: "console", kind: "redirect", uri: "https://app.old.example/auth/callback" },
    { app: "console", kind: "post-logout", uri: "https://app.old.example/" },
    { app: "console", kind: "redirect", uri: "https://ops.old.example/auth/callback" },
  ],
  webhooks: [
    { key: "billing.stripe", path: "/webhooks/billing/stripe" },
    { key: "work.linear", path: "/webhooks/work/linear" },
  ],
};

/** The checklist of the move from app.old.example to app.example.com. */
const items = () =>
  cutoverChecklist({ oldHost: "app.old.example", newHost: "app.example.com", sources: SOURCES });

describe(cutoverChecklist, () => {
  /** Every declared callback and webhook appears exactly once, old and new. */
  it("lists every provider callback and webhook once with its old and new URL", () => {
    const changes = items().filter((item) => item.phase === "change");
    expect(changes.map(({ subject, oldUrl, newUrl }) => [subject, oldUrl, newUrl])).toEqual([
      [
        "github sign-in callback",
        "https://app.old.example/auth/callback/github",
        "https://app.example.com/auth/callback/github",
      ],
      [
        "google sign-in callback",
        "https://app.old.example/auth/callback/google",
        "https://app.example.com/auth/callback/google",
      ],
      ["google JavaScript origin", "https://app.old.example", "https://app.example.com"],
      [
        "console redirect URI",
        "https://app.old.example/auth/callback",
        "https://app.example.com/auth/callback",
      ],
      ["console post-logout URI", "https://app.old.example/", "https://app.example.com/"],
      [
        "billing.stripe webhook",
        "https://app.old.example/webhooks/billing/stripe",
        "https://app.example.com/webhooks/billing/stripe",
      ],
      [
        "work.linear webhook",
        "https://app.old.example/webhooks/work/linear",
        "https://app.example.com/webhooks/work/linear",
      ],
    ]);
    // The ops host is not this move's.
    expect(changes.some((item) => item.oldUrl?.includes("ops.old.example"))).toBe(false);
  });

  /** Each line says where; Stripe's says to edit in place. */
  it("names each console, and tells Stripe to edit the existing endpoint in place", () => {
    const stripe = items().find((item) => item.subject === "billing.stripe webhook");
    expect(stripe?.where).toContain("edit the EXISTING endpoint's URL in place");
    const github = items().find((item) => item.subject === "github sign-in callback");
    expect(github?.where).toContain("Callback URL");
  });

  /** The fixed steps of the Tanel launch are always listed; Stripe adds the portal return link. */
  it("lists the fixed steps before and after the flip", () => {
    const subjects = items().map((item) => `${item.phase}: ${item.subject}`);
    expect(subjects).toEqual(
      expect.arrayContaining([
        "before: deploy the prep",
        "before: create DNS early",
        "before: Turnstile hostnames",
        "after: billing portal return link",
        "after: sign in on the new host",
        "after: tabs left open",
      ]),
    );
    expect(items().find((item) => item.subject === "sign in on the new host")?.where).toContain(
      "state_not_found",
    );
  });

  /** A URL, a port or the same host twice is no move. */
  it("refuses a host that is not bare, and two equal hosts", () => {
    for (const [oldHost, newHost] of [
      ["https://app.old.example", "app.example.com"],
      ["app.old.example", "app.example.com:8443"],
      ["app.example.com", "app.example.com"],
    ] as const)
      expect(() => cutoverChecklist({ oldHost, newHost, sources: SOURCES })).toThrow(
        RunwayUnresolvedError,
      );
  });
});

describe(renderCutoverChecklist, () => {
  /** Three task lists under one heading; a change shows both URLs and its console. */
  it("renders three task lists with each change's URLs", () => {
    const text = renderCutoverChecklist(items(), "app.old.example", "app.example.com");
    expect(text.startsWith("## After cutover: app.old.example to app.example.com\n")).toBe(true);
    expect(text).toContain("### Before the flip");
    expect(text).toContain("### Change every URL");
    expect(text).toContain("### After the flip");
    expect(text).toContain(
      "- [ ] work.linear webhook: `https://app.old.example/webhooks/work/linear` to `https://app.example.com/webhooks/work/linear` (Linear, Settings, API",
    );
  });
});
