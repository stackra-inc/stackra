/**
 * Stackra file contract:
 * Purpose: unit tests of `dockerDriverRefusals` (STA-3294, question 10, risk R5): a service member whose dev config
 *          selects a driver served by a dev compose container (here `cache.driver: valkey` beside a root `valkey` block)
 *          is refused by name, `--no-infra` included; a root default selection counts for every service member that
 *          does not override it; a member's own memory driver overrides it; a container no member selects is refused
 *          unless `--no-infra`; an opt-in block counts only when `--infra` asks for it; nothing at all is refused for a
 *          workspace whose dev infra runs no container. A section the member only partly sets still inherits the
 *          root's driver, and `actions.stores.<store>: valkey` counts (review L2); a member run turbo started leaves
 *          the containers to its root run but still refuses its own selection (review M4).
 * Boundary: test only; a temporary pnpm workspace with a root runway and one or two service members, removed after
 *           each test; nothing runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 (question 10; review L2, M4).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { dockerDriverRefusals } from "#node/dev-postgres/functions/docker-driver-refusals.function";

let root = "";

/** A digest-pinned image of `name`. */
const pinned = (name: string): string => `"${name}@sha256:${"a".repeat(64)}"`;

/** The Valkey block of the root runway's dev infra. */
const VALKEY = `valkey: { image: ${pinned("valkey/valkey:8.1")}, port: 6379 }`;

/** The opt-in observability block of the root runway's dev infra. */
const OTEL = `"otel-lgtm": { image: ${pinned("grafana/otel-lgtm:0.37.0")}, grpcPort: 4317, httpPort: 4318, uiPort: 3000, when: opt-in }`;

/**
 * Writes the root runway: its dev infra blocks, and optionally the dev service defaults' config lines.
 *
 * @param infra - YAML lines under `environments.dev.infra`.
 * @param defaults - YAML lines under `environments.dev.defaults.service.config`.
 */
function rootRunway(infra: readonly string[], defaults: readonly string[] = []): void {
  writeFileSync(
    join(root, "runway.yaml"),
    [
      "version: 3",
      "project: acme",
      "environments:",
      "  dev:",
      "    infra:",
      "      gateway: { port: 4000, dashboard: 9400 }",
      ...infra.map((line) => `      ${line}`),
      ...(defaults.length === 0
        ? []
        : [
            "    defaults:",
            "      service:",
            "        config:",
            ...defaults.map((line) => `          ${line}`),
          ]),
      "",
    ].join("\n"),
  );
}

/**
 * Writes one service member at `services/<name>` with its dev config lines.
 *
 * @param name - the folder and the package name's last part.
 * @param config - YAML lines under `environments.dev.config`.
 */
function service(name: string, config: readonly string[] = []): void {
  const dir = join(root, "services", name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, "package.json"),
    JSON.stringify({ name: `@acme/${name}`, stackra: { tier: "service" } }),
  );
  writeFileSync(
    join(dir, "runway.yaml"),
    [
      "version: 3",
      "environments:",
      "  dev:",
      ...(config.length === 0 ? [] : ["    config:", ...config.map((line) => `      ${line}`)]),
      "",
    ].join("\n"),
  );
}

/** The options of a plain `stackra dev --postgres` run on lane 0. */
const PLAIN = { lane: 0, optIn: [], noInfra: false } as const;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-dev-postgres-"));
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - services/*\n");
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe(dockerDriverRefusals, () => {
  it("refuses a member that selects a container driver, by name, --no-infra included", () => {
    rootRunway([VALKEY]);
    service("shop", ["cache: { driver: valkey }"]);
    const expected =
      "stackra dev --postgres: @acme/shop selects config.cache.driver: valkey for dev, served by the valkey container, which needs Docker; pick a driver that runs without a container for dev, or run `stackra dev` without --postgres";
    expect(dockerDriverRefusals(root, root, PLAIN)).toEqual([expected]);
    expect(dockerDriverRefusals(root, root, { ...PLAIN, noInfra: true })).toEqual([expected]);
  });

  it("applies a root default selection to each member that does not override it", () => {
    rootRunway([VALKEY], ["cache: { driver: valkey }"]);
    service("shop");
    service("billing", ["cache: { driver: memory }"]);
    const lines = dockerDriverRefusals(root, root, { ...PLAIN, noInfra: true });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("@acme/shop selects config.cache.driver: valkey");
    // Run inside the member that overrides it, only that member counts: nothing is refused.
    expect(
      dockerDriverRefusals(root, join(root, "services", "billing"), { ...PLAIN, noInfra: true }),
    ).toEqual([]);
  });

  it("refuses a container no member selects unless --no-infra, and an opt-in only when asked", () => {
    rootRunway([VALKEY, OTEL]);
    service("shop");
    expect(dockerDriverRefusals(root, root, PLAIN)).toEqual([
      "stackra dev --postgres: environments.dev.infra.valkey starts a container, which needs Docker; add --no-infra, or run `stackra dev` without --postgres",
    ]);
    expect(dockerDriverRefusals(root, root, { ...PLAIN, optIn: ["otel-lgtm"] })).toHaveLength(2);
    expect(dockerDriverRefusals(root, root, { ...PLAIN, noInfra: true })).toEqual([]);
  });

  it("inherits the root's driver field by field, and reads actions.stores values (L2)", () => {
    rootRunway([VALKEY], ["cache: { driver: valkey }"]);
    service("shop", ["cache: { ttl: 60 }"]);
    service("billing", [
      "cache: { driver: memory }",
      "actions: { stores: { idempotency: valkey } }",
    ]);
    const lines = dockerDriverRefusals(root, root, { ...PLAIN, noInfra: true });
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("@acme/billing selects config.actions.stores.idempotency: valkey");
    expect(lines[1]).toContain("@acme/shop selects config.cache.driver: valkey");
  });

  it("leaves the containers to the root run in a member run turbo started, not the member's selection (M4)", () => {
    rootRunway([VALKEY]);
    service("shop");
    service("billing", ["cache: { driver: valkey }"]);
    const member = join(root, "services", "shop");
    expect(dockerDriverRefusals(root, member, { ...PLAIN, turboMember: true })).toEqual([]);
    expect(dockerDriverRefusals(root, member, PLAIN)).toHaveLength(1);
    expect(
      dockerDriverRefusals(root, join(root, "services", "billing"), {
        ...PLAIN,
        turboMember: true,
      }),
    ).toEqual([expect.stringContaining("@acme/billing selects config.cache.driver: valkey")]);
  });

  it("refuses nothing when the dev infra runs no container", () => {
    rootRunway([]);
    service("shop", ["cache: { driver: valkey }"]);
    expect(dockerDriverRefusals(root, root, PLAIN)).toEqual([]);
  });
});
