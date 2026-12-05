/**
 * Stackra file contract:
 * Purpose: unit tests of `runtimeConfigOf` (STA-3273): the proof app's facts give the runtime config the proof image
 *          was built with (the database on `postgres` as the app role, the topic and subscription on `nsqd`, the
 *          secret by its variable name), and a group with nothing to reach gets only its metadata.
 * Boundary: test only; pure input. The config holds names, never a value.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the 2026-12-04 loop 1 plan, step 10; ADR 0173.
 */
import { describe, expect, it } from "@stackra/testing";

import { COMPOSE_FACTS } from "#core/functions/__tests__/fixtures/compose-facts.fixture";
import { runtimeConfigOf } from "#core/functions/runtime-config-of.function";

/** The proof's published base address. */
const BASE = "http://127.0.0.1:18080";

describe("runtimeConfigOf", () => {
  it("maps the database, the queue and the secret to the Compose services and variables", () => {
    expect(
      runtimeConfigOf({
        project: "compose-proof",
        environment: "production",
        baseUrl: BASE,
        facts: COMPOSE_FACTS,
      }),
    ).toEqual({
      $schema: "https://encore.dev/schemas/infra.schema.json",
      metadata: {
        app_id: "compose-proof",
        env_name: "production",
        env_type: "production",
        cloud: "self-hosted",
        base_url: BASE,
      },
      log_config: "info",
      // One process per member: each finds the others at their Compose service.
      service_discovery: {
        catalogue: { base_url: "http://app-catalogue:8080" },
        channels: { base_url: "http://app-channels:8080" },
      },
      graceful_shutdown: { total: 30 },
      sql_servers: [
        {
          host: "postgres:5432",
          tls_config: { disabled: true },
          databases: {
            channels: {
              name: "channels",
              username: "stackra_app",
              password: { $env: "STACKRA_DB_APP_PASSWORD" },
            },
          },
        },
      ],
      pubsub: [
        {
          type: "nsq",
          hosts: "nsqd:4150",
          topics: {
            "catalogue-event-item-published-v1": {
              name: "catalogue-event-item-published-v1",
              subscriptions: {
                "channels-catalogue-item-published-v1": {
                  name: "channels-catalogue-item-published-v1",
                },
              },
            },
          },
        },
      ],
      secrets: { STACKRA_AUTH_SIGNING_KEY: { $env: "STACKRA_AUTH_SIGNING_KEY" } },
    });
  });

  it("writes only the metadata for a group with no database, topic or secret, as a development type off production", () => {
    const config = runtimeConfigOf({
      project: "acme",
      environment: "staging",
      baseUrl: BASE,
      facts: { ...COMPOSE_FACTS, services: ["catalogue"], databases: [], topics: [], secrets: [] },
    });
    expect(Object.keys(config)).toEqual(["$schema", "metadata", "log_config", "graceful_shutdown"]);
    expect(config["metadata"]).toMatchObject({ env_name: "staging", env_type: "development" });
  });

  it("finds an adopted engine service at its member's Compose service (R4-H1)", () => {
    const config = runtimeConfigOf({
      project: "compose-proof",
      environment: "production",
      baseUrl: "http://127.0.0.1:18080",
      facts: {
        ...COMPOSE_FACTS,
        services: ["catalogue", "orders"],
        members: [
          { member: "catalogue", service: "catalogue" },
          { member: "shop", service: "orders" },
        ],
      },
    });
    expect(config["service_discovery"]).toEqual({
      catalogue: { base_url: "http://app-catalogue:8080" },
      orders: { base_url: "http://app-shop:8080" },
    });
  });
});
