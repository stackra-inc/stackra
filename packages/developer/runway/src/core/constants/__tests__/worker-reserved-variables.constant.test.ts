/**
 * Stackra file contract:
 * Purpose: unit tests of `WORKER_RESERVED_VARIABLES` as `CLOUDFLARE_WORKERS_SETTINGS_SCHEMA` applies it: a Worker
 *          member whose plain `vars`, or whose `secrets` (as a list or as a map), name `STACKRA_WORKER_PLATFORM` is
 *          refused with a message naming it, and a member without it still parses (ADR 0542 review of the router lane:
 *          the variable would let a deployed Worker read as a developer machine).
 * Boundary: test only; parses settings objects, reads no file.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 2); ADR 0206.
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
  it("names the platform variable the Workers runtime reads", () => {
    expect(WORKER_RESERVED_VARIABLES).toEqual(["STACKRA_WORKER_PLATFORM"]);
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
