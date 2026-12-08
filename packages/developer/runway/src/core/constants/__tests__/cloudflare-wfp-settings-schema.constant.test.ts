/**
 * Stackra file contract:
 * Purpose: unit tests of `CLOUDFLARE_WFP_SETTINGS_SCHEMA`'s extra tags: a plain lower-case tag is kept, and a tag under
 *          one of the destination's own prefixes (`tenant-`, `app-`, `env-`, `sha-`, `bundle-`) is refused, because the
 *          destination reads those back as the commit (`current`) and the owner (`wfpOwnerIssuesOf`).
 * Boundary: test only; pure. Reads the shared `cloudflare-wfp` settings fixture through the `#core` alias.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-08); STA-3622.
 */
import { describe, expect, it } from "@stackra/testing";

import { CLOUDFLARE_WFP_SETTINGS_SCHEMA } from "#core/constants/cloudflare-wfp-settings-schema.constant";
import { WFP_INPUT } from "#core/functions/__tests__/fixtures/worker-bundle.fixture";

/** Whether the settings with `tags` as their extra tags parse. */
const parses = (tags: readonly string[]): boolean =>
  CLOUDFLARE_WFP_SETTINGS_SCHEMA.safeParse({ ...WFP_INPUT, tags }).success;

describe("CLOUDFLARE_WFP_SETTINGS_SCHEMA: extra tags", () => {
  it("keeps a plain lower-case tag", () => {
    expect(parses(["plan-free", "team-blue"])).toBe(true);
  });

  it("refuses a tag under one of the destination's own prefixes", () => {
    for (const tag of [
      "tenant-other",
      "app-other",
      "env-blue",
      `sha-${"f".repeat(40)}`,
      "bundle-x",
    ])
      expect(parses([tag])).toBe(false);
  });
});
