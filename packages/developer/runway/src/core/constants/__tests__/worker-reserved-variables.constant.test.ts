/**
 * Stackra file contract:
 * Purpose: unit tests of `WORKER_RESERVED_VARIABLES` as `CLOUDFLARE_WORKERS_SETTINGS_SCHEMA` applies it: a Worker
 *          member whose plain `vars`, or whose `secrets` (as a list or as a map), name `STACKRA_WORKER_PLATFORM` or the
 *          local dev run marker `STACKRA_WORKER_DEV_RUN` is refused with a message naming it, and a member without them
 *          still parses (ADR 0542 review of the router lane: the variable would let a deployed Worker read as a
 *          developer machine; STA-3793: the marker would let it seed a dev owner).
 * Boundary: test only; parses settings objects, reads no file.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 2); ADR 0206; STA-3793.
 */
import { describe, expect, it } from "@stackra/testing";

import { CLOUDFLARE_WORKERS_SETTINGS_SCHEMA } from "#core/constants/cloudflare-workers-settings-schema.constant";
import { WORKER_RESERVED_VARIABLES } from "#core/constants/worker-reserved-variables.constant";

/** The target with one member `w` carrying `extra`. */
const parse = (extra: Record<string, unknown>) =>
  CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.safeParse({
    compatibilityDate: "2026-10-01",
    members: { w: { path: "workers/w", ...extra } },
  });

describe("WORKER_RESERVED_VARIABLES", () => {
  it("names the platform variable and the dev run marker the Workers runtime reads", () => {
    expect(WORKER_RESERVED_VARIABLES).toEqual([
      "STACKRA_WORKER_PLATFORM",
      "STACKRA_WORKER_DEV_RUN",
      "STACKRA_DEV_ISSUER_KEYS",
    ]);
  });

  it("refuses the dev issuer's key set as a plain var or a secret (STA-3978)", () => {
    expect(parse({ vars: ["STACKRA_DEV_ISSUER_KEYS"] }).success).toBe(false);
    expect(parse({ secrets: ["STACKRA_DEV_ISSUER_KEYS"] }).success).toBe(false);
  });

  it("refuses the dev run marker as a plain var or a secret, so a deployed Worker never seeds (STA-3793)", () => {
    const vars = parse({ vars: ["STACKRA_WORKER_DEV_RUN"] });
    expect(vars.success).toBe(false);
    expect(JSON.stringify(vars.error?.issues)).toContain("STACKRA_WORKER_DEV_RUN");
    expect(parse({ optionalVars: ["STACKRA_WORKER_DEV_RUN"] }).success).toBe(false);
    expect(parse({ secrets: ["STACKRA_WORKER_DEV_RUN"] }).success).toBe(false);
    expect(parse({ secrets: { STACKRA_WORKER_DEV_RUN: "OTHER" } }).success).toBe(false);
  });

  it("refuses it as a plain var or a secret, list or map, and keeps other names", () => {
    const vars = parse({ vars: ["FEATURE_FLAG", "STACKRA_WORKER_PLATFORM"] });
    expect(vars.success).toBe(false);
    expect(JSON.stringify(vars.error?.issues)).toContain("STACKRA_WORKER_PLATFORM");
    expect(parse({ secrets: ["STACKRA_WORKER_PLATFORM"] }).success).toBe(false);
    expect(parse({ secrets: { STACKRA_WORKER_PLATFORM: "OTHER" } }).success).toBe(false);
    expect(parse({ vars: ["FEATURE_FLAG"], secrets: ["API_KEY"] }).success).toBe(true);
  });
});
