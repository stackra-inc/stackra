/**
 * Stackra file contract:
 * Purpose: unit tests of `wfpTargetOf`: it finds the `cloudflare-wfp` services target of an environment in the root
 *          `runway.yaml` with the destination's settings, builds the provider over the repository root with gen's
 *          exporter injected, and refuses an environment that sends nothing to `cloudflare-wfp`.
 * Boundary: test only; writes a throwaway root runway under the system temp folder, removed after each test; runs no
 *           gen and reaches no Cloudflare API.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-08).
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { wfpTargetOf } from "#node/runway-deploy/functions/wfp-target-of.function";

/** A root runway that sends production's services to `cloudflare-wfp` and staging's to compose. */
const RUNWAY = [
  "version: 3",
  "project: shop",
  "product:",
  "  key: shop",
  "environments:",
  "  staging:",
  "    destinations:",
  "      services: compose",
  "  production:",
  "    destinations:",
  "      services: cloudflare-wfp",
  "targets:",
  "  cloudflare-wfp:",
  "    namespace: agentic-apps",
  "    ids:",
  "      app: $STACKRA_APP_ID",
  "    members:",
  "      orders:",
  "        path: services/orders",
  "    compatibilityDate: 2026-12-01",
  "",
].join("\n");

/** Swallows output. */
const quiet = { out: () => undefined, err: () => undefined, inherit: false };

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-wfp-target-"));
  writeFileSync(join(root, "runway.yaml"), RUNWAY);
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe(wfpTargetOf, () => {
  it("answers the cloudflare-wfp target and a provider over the root with gen's exporter", () => {
    const { provider, target } = wfpTargetOf(root, "production", quiet);
    expect(target.destination).toBe("cloudflare-wfp");
    expect(target.environment).toBe("production");
    expect(target.settings).toMatchObject({ namespace: "agentic-apps" });
    expect(provider.destination).toBe("cloudflare-wfp");
    expect(provider.root).toBe(root);
    expect(typeof provider.exportWorker).toBe("function");
  });

  it("refuses an environment that sends nothing to cloudflare-wfp", () => {
    expect(() => wfpTargetOf(root, "staging", quiet)).toThrow(/sends nothing to cloudflare-wfp/);
  });
});
