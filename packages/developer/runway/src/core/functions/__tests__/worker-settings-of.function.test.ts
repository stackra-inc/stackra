/**
 * Stackra file contract:
 * Purpose: unit tests of `workerSettingsOf`: the base applies to every Worker, a preset, the repository's defaults and
 *          the member each override the layer below key by key, and the target's compatibility date is the fallback.
 *          A placement is one choice, replaced whole by a later layer; a member with a `service` block and no kind
 *          ships under `services` and keeps its service settings out of the operational ones (ADR 0542).
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0519 (decision 2); STA-1988.
 */
import { describe, expect, it } from "@stackra/testing";

import { CLOUDFLARE_WORKERS_SETTINGS_SCHEMA } from "#core/constants/cloudflare-workers-settings-schema.constant";
import { workerSettingsOf } from "#core/functions/worker-settings-of.function";

const target = (extra: Record<string, unknown>) =>
  CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.parse({
    compatibilityDate: "2026-10-01",
    members: { w: { path: "workers/w", ...extra } },
  });

describe("workerSettingsOf", () => {
  /** A site, a tool and a cache ship at once unless the member names steps. */
  it("keeps the public-site, internal-tool and cache presets at one step", () => {
    for (const preset of ["public-site", "internal-tool", "cache"])
      expect(workerSettingsOf(target({ preset }), "w").rollout).toEqual([100]);
    expect(workerSettingsOf(target({ preset: "cache", rollout: [25, 100] }), "w").rollout).toEqual([
      25, 100,
    ]);
  });

  it("gives a member with no preset the base and the root's compatibility date", () => {
    const settings = workerSettingsOf(target({}), "w");
    expect(settings.compatibilityDate).toBe("2026-10-01");
    expect(settings.workersDev).toBe(false);
    expect(settings.rollout).toEqual([10, 50, 100]);
    expect(settings.observability).toEqual({
      logs: true,
      invocationLogs: true,
      issues: true,
      redactQueryString: true,
    });
  });

  it("merges preset, defaults and member key by key, later winning", () => {
    const parsed = CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.parse({
      defaults: { compatibilityDate: "2026-11-01", observability: { headSamplingRate: 0.5 } },
      members: {
        w: { path: "workers/w", preset: "api", observability: { issues: false } },
      },
    });
    const settings = workerSettingsOf(parsed, "w");
    expect(settings.compatibilityDate).toBe("2026-11-01");
    expect(settings.observability).toEqual({
      logs: true,
      invocationLogs: true,
      issues: false,
      redactQueryString: true,
      traces: true,
      headSamplingRate: 0.5,
    });
  });

  it("refuses an unknown preset or Worker key", () => {
    expect(() => target({ preset: "nope" })).toThrow();
    expect(() => target({ coloHint: "x" })).toThrow();
  });

  it("applies the member's entry for the deploy's environment last", () => {
    const t = target({ workersDev: false, environments: { dev: { workersDev: true } } });
    expect(workerSettingsOf(t, "w", "dev").workersDev).toBe(true);
    expect(workerSettingsOf(t, "w", "production").workersDev).toBe(false);
  });

  it("replaces a placement whole, never merging Smart Placement with a region", () => {
    const t = target({
      placement: { mode: "smart" },
      environments: { production: { placement: { region: "aws:eu-central-1" } } },
    });
    expect(workerSettingsOf(t, "w", "production").placement).toEqual({
      region: "aws:eu-central-1",
    });
    expect(workerSettingsOf(t, "w", "staging").placement).toEqual({ mode: "smart" });
  });

  it("ships a member with a service block under services and keeps the block out of its settings", () => {
    const t = target({ service: { hyperdrive: { id: "W_HYPERDRIVE_ID" } } });
    expect(t.members["w"]?.kind).toBe("services");
    expect(t.members["w"]?.service?.queues.deadLetterSuffix).toBe("-dlq");
    expect(t.members["w"]?.service?.name).toBe("{member}-{environment}");
    expect(Object.keys(workerSettingsOf(t, "w"))).not.toContain("service");
    // A written kind wins.
    expect(target({ kind: "web", service: {} }).members["w"]?.kind).toBe("web");
  });
});
