/**
 * Stackra file contract:
 * Purpose: unit tests of `wfpOwnerIssuesOf`: no live script and a live script with the deploy's own app, environment
 *          and tenant tags pass; a script of another app, another environment or another tenant is refused (the
 *          dash-joined name collision `a-b` + `c` against `a` + `b-c` among them); a script this destination did not
 *          upload (no `app-` tag) is refused; a deploy that gained a tenant keeps a tenant-less script of its own app.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-08); STA-3622.
 */
import { describe, expect, it } from "@stackra/testing";

import { wfpOwnerIssuesOf } from "#core/functions/wfp-owner-issues-of.function";

/** The deploy's ids: tenant `acme`, app `shop-42`. */
const IDS = { app: "shop-42", scope: "acme", script: "acme-shop-42-production" } as const;

/** A live script carrying `tags`. */
const live = (...tags: string[]): { readonly tags: readonly string[] } => ({ tags });

describe("wfpOwnerIssuesOf", () => {
  it("passes a first deploy and a script carrying the deploy's own tags", () => {
    expect(wfpOwnerIssuesOf(null, IDS, "production")).toEqual([]);
    expect(
      wfpOwnerIssuesOf(
        live("tenant-acme", "app-shop-42", "env-production", `sha-${"a".repeat(40)}`, "team-x"),
        IDS,
        "production",
      ),
    ).toEqual([]);
  });

  it("refuses another tenant's app that renders the same dash-joined name", () => {
    const issues = wfpOwnerIssuesOf(
      live("tenant-a-b", "app-c", "env-production"),
      { app: "b-c", scope: "a", script: "a-b-c-production" },
      "production",
    );
    expect(issues.map((issue) => issue.path)).toEqual([
      "targets.cloudflare-wfp.script",
      "targets.cloudflare-wfp.script",
    ]);
    expect(issues[0]?.message).toContain("belongs to app c, not b-c");
    expect(issues[1]?.message).toContain("belongs to tenant a-b, not a");
  });

  it("refuses another environment's script and a script this destination did not upload", () => {
    expect(
      wfpOwnerIssuesOf(live("tenant-acme", "app-shop-42", "env-staging"), IDS, "production")[0]
        ?.message,
    ).toContain("environment staging, not production");
    expect(wfpOwnerIssuesOf(live("owner-someone"), IDS, "production")[0]?.message).toContain(
      "carries no app- tag",
    );
  });

  it("keeps a tenant-less script of the same app, and refuses a tenant's script to a tenant-less deploy", () => {
    expect(wfpOwnerIssuesOf(live("app-shop-42", "env-production"), IDS, "production")).toEqual([]);
    const unscoped = { app: "shop-42", script: "shop-42-production" };
    expect(
      wfpOwnerIssuesOf(
        live("tenant-acme", "app-shop-42", "env-production"),
        unscoped,
        "production",
      )[0]?.message,
    ).toContain("tenant acme, not (no tenant)");
  });
});
