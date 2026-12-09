/**
 * Stackra file contract:
 * Purpose: unit tests of `startScopeMobileJob` (STA-3666): a tenant's job builds under the scope's own connected
 *          store accounts, falls back to the platform's only where allowed, refuses an `own` job without the scope's
 *          own account for a store the app targets (and after that account is revoked), never uses another tenant's
 *          accounts, and refuses an app the root runway lacks; the white-label job is handed the event, its own
 *          bundle ids and EAS project untouched; the ADR 0545 store-connection facts (`connectionFacts`) reach the
 *          white-label job as its `connections`, and the scope's connection store never does.
 * Boundary: test only; a temporary root runway, the per-tenant fake connection store and a fake white-label starter,
 *           so nothing is built or submitted.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0439 (decision 8); STA-3666; ADR 0545 (decision 6); STA-3734.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type {
  MobileConnectionLookup,
  MobileJobResult,
  WhiteLabelBuildRequested,
  WhiteLabelJobRequest,
} from "@stackra/runway/node";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { MobileInfraInvalidError } from "#core/errors/mobile-infra-invalid.error";
import { scopeConnections } from "#core/functions/__tests__/fixtures/scope-connections.fixture";
import { startScopeMobileJob } from "#node/functions/start-scope-mobile-job.function";

let repository: string;
let started: WhiteLabelJobRequest[];

/** ADR 0545 connection facts that find every Connection in the member's own Apple team. */
const connectionFacts: MobileConnectionLookup = async () => ({ team: "ACME000001" });

/** A white-label starter that records the request instead of building. */
const start = async (request: WhiteLabelJobRequest): Promise<MobileJobResult> => {
  started.push(request);
  return { app: request.event.app } as MobileJobResult;
};

/** The event of `scopeId` for the shopper app, with its own ids and EAS project. */
const eventOf = (scopeId: string): WhiteLabelBuildRequested => ({
  buildId: "wlb_1",
  scopeId,
  app: "shopper",
  identity: {
    scheme: null,
    links: [],
    name: { en: "Acme Shop" },
    ios: { bundleId: `com.${scopeId}.shop` },
    android: { package: `com.${scopeId}.shop` },
  },
  entitlements: ["commerce.white_label"],
  eas: { project: `eas-${scopeId}` },
});

/** The job of `scopeId` against its own tenant store. */
const jobOf = (
  scopeId: string,
  connections: ReturnType<typeof scopeConnections>,
  accounts?: "own" | "own-or-managed",
) =>
  startScopeMobileJob({
    event: eventOf(scopeId),
    connections: connections.storeOf(scopeId),
    ...(accounts === undefined ? {} : { accounts }),
    repository,
    templateDir: join(repository, ".stackra", "mobile", "shopper"),
    environment: "production",
    start,
  });

beforeEach(() => {
  started = [];
  repository = mkdtempSync(join(tmpdir(), "stackra-tenant-job-"));
  writeFileSync(
    join(repository, "runway.yaml"),
    JSON.stringify({
      version: 3,
      project: "commerce",
      environments: {},
      mobile: {
        shopper: {
          template: "os/mobile@3",
          identity: {
            ios: { bundleId: "com.example.shop" },
            android: { package: "com.example.shop" },
          },
          stores: { apple: { account: "platform" }, google: { account: "platform" } },
          eas: { channel: "production" },
          whiteLabel: { modes: ["managed", "bring-your-own"] },
        },
      },
    }),
  );
});

afterEach(() => rmSync(repository, { recursive: true, force: true }));

describe("startScopeMobileJob", () => {
  it("builds under the scope's own accounts, and the platform's where it has none", async () => {
    const connections = scopeConnections({ acme: ["app_store", "google_play"], bistro: [] });
    await jobOf("acme", connections);
    await jobOf("bistro", connections);
    expect(started.map((request) => request.stores)).toEqual([
      [
        { store: "app_store", owner: "scope", connection: "conn_acme_app_store" },
        { store: "google_play", owner: "scope", connection: "conn_acme_google_play" },
      ],
      [
        { store: "app_store", owner: "platform", account: "platform" },
        { store: "google_play", owner: "platform", account: "platform" },
      ],
    ]);
    // The scope's own ids and EAS project travel to the white-label job in its event.
    expect(started[0]?.event.identity.ios).toEqual({ bundleId: "com.acme.shop" });
    expect(started[0]?.event.eas).toEqual({ project: "eas-acme" });
  });

  it("refuses an own-accounts job without the scope's own account, and after one is revoked", async () => {
    const connections = scopeConnections({ acme: ["app_store", "google_play"], bistro: [] });
    await expect(jobOf("bistro", connections, "own")).rejects.toMatchObject({
      issues: [{ path: "connections.app_store" }, { path: "connections.google_play" }],
    });
    await jobOf("acme", connections, "own");
    connections.revoke("acme", "google_play");
    await expect(jobOf("acme", connections, "own")).rejects.toBeInstanceOf(MobileInfraInvalidError);
    expect(started).toHaveLength(1);
  });

  it("hands the ADR 0545 connection facts to the white-label job as its connections, never the store", async () => {
    const connections = scopeConnections({ acme: ["app_store", "google_play"] });
    await jobOf("acme", connections);
    // Without facts, the white-label job gets no connections port, so an own-account build is refused there.
    expect(started[0]).not.toHaveProperty("connections");

    await startScopeMobileJob({
      event: eventOf("acme"),
      connections: connections.storeOf("acme"),
      connectionFacts,
      repository,
      templateDir: join(repository, ".stackra", "mobile", "shopper"),
      environment: "production",
      start,
    });
    expect(started[1]?.connections).toBe(connectionFacts);
  });

  it("refuses an app the root runway does not have", async () => {
    const connections = scopeConnections({ acme: [] });
    await expect(
      startScopeMobileJob({
        event: { ...eventOf("acme"), app: "missing" },
        connections: connections.storeOf("acme"),
        repository,
        templateDir: join(repository, ".stackra"),
        environment: "production",
        start,
      }),
    ).rejects.toMatchObject({ issues: [{ path: "mobile.missing" }] });
  });
});
