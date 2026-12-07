/**
 * Stackra file contract:
 * Purpose: unit tests of `workersTarget` (`stackra create --target workers`, ADR 0542): the root runway gets the
 *          `cloudflare` hosting preset, each deployed environment the Workers target's preset (`WORKERS_SERVICE_CONFIG`,
 *          the edge nonce store on the Durable Object cache included) as service config defaults (an
 *          environment with its own destinations names `cloudflare-workers` there), dev names `cloudflare-workers` with
 *          the same preset (so `stackra dev` runs on local workerd with no Docker, STA-3294 Q10), each service
 *          becomes a generated service member with its Hyperdrive id named by an env var, comments are kept, and a
 *          starter with no root runway is returned unchanged.
 * Boundary: test only; pure, in-memory files.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 2, 4 and 9); ADR 0515; STA-3294 (Q10).
 */
import { describe, expect, it } from "@stackra/testing";
import { parse } from "yaml";

import { workersTarget } from "#node/create/functions/workers-target.function";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** A starter with a commented root runway, two services and an app. */
const STARTER = new Map<string, Uint8Array>([
  [
    "runway.yaml",
    encoder.encode(
      [
        "# The root runway.",
        "version: 3",
        "project: acme",
        "environments:",
        "  dev: {}",
        "  staging:",
        "    region: me",
        "  production:",
        "    region: me",
        "    destinations:",
        "      services: compose",
        "",
      ].join("\n"),
    ),
  ],
  ["services/example/package.json", encoder.encode("{}")],
  ["services/notes-api/package.json", encoder.encode("{}")],
  ["apps/web/package.json", encoder.encode("{}")],
]);

/** The value at `keys` under `value`, or `undefined`. */
function dig(value: unknown, ...keys: readonly string[]): unknown {
  let at = value;
  for (const key of keys)
    at = typeof at === "object" && at !== null ? (at as Record<string, unknown>)[key] : undefined;
  return at;
}

describe("workersTarget", () => {
  it("sends the deployed environments' services to Workers with the Workers drivers", () => {
    const text = decoder.decode(workersTarget(STARTER).get("runway.yaml"));
    const runway: unknown = parse(text);
    expect(text.startsWith("# The root runway.")).toBe(true);
    expect(dig(runway, "hosting")).toBe("cloudflare");
    const preset = {
      queue: { driver: "cloudflare_queues", broker: { driver: "cloudflare_queues" } },
      database: { driver: "hyperdrive" },
      locking: { driver: "durable_object" },
      // The edge guard's nonces on the Durable Object cache, so a replay is refused in every isolate
      cache: { driver: "durable_object" },
      "app.edge": { nonces: "cache" },
    };
    expect(dig(runway, "environments", "staging", "defaults", "service", "config")).toEqual(preset);
    // Dev takes no hosting preset, so it names Workers itself: `stackra dev` serves on local workerd, no Docker.
    expect(dig(runway, "environments", "dev")).toEqual({
      destinations: { services: "cloudflare-workers" },
      defaults: { service: { config: preset } },
    });
    // Production writes its own destinations, so it names the Workers target there.
    expect(dig(runway, "environments", "production", "destinations")).toEqual({
      services: "cloudflare-workers",
    });
    expect(dig(runway, "targets", "cloudflare-workers")).toEqual({
      compatibilityDate: "2026-10-06",
      members: {
        example: {
          path: "services/example",
          service: { hyperdrive: { id: "EXAMPLE_HYPERDRIVE_ID" } },
        },
        "notes-api": {
          path: "services/notes-api",
          service: { hyperdrive: { id: "NOTES_API_HYPERDRIVE_ID" } },
        },
      },
    });
  });

  it("returns a starter with no root runway unchanged", () => {
    const files = new Map([["package.json", encoder.encode("{}")]]);
    expect(workersTarget(files)).toEqual(files);
  });
});
