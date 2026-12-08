/**
 * Stackra file contract:
 * Purpose: test fixture: the build facts of the Compose proof's app (STA-3273), as gen's exporter wrote them for
 *          `.stackra/build/app/stackra-build.json`: two services, one database with migrations, one topic with one
 *          subscription, one cron and one secret, the migrate command, the package manager and the in-process
 *          scheduler; plus a helper for a golden fixture's body.
 * Boundary: test only; checked through `BUILD_FACTS_SCHEMA`, so it is a valid facts file. Every value is test data.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the 2026-12-04 loop 1 plan, step 10.
 */
import { readFileSync } from "node:fs";

import { BUILD_FACTS_SCHEMA } from "#core/constants/build-facts-schema.constant";
import type { ComposeBuildFacts } from "#core/types/compose-build-facts.type";

/** The proof app's facts. */
export const COMPOSE_FACTS: ComposeBuildFacts = BUILD_FACTS_SCHEMA.parse({
  version: 1,
  group: "app",
  engine: "1.58.10",
  packageManager: "pnpm@12.16.1",
  services: ["catalogue", "channels"],
  databases: [
    { name: "channels", service: "channels", migrations: "services/channels/migrations" },
  ],
  topics: [
    {
      name: "catalogue-event-item-published-v1",
      subscriptions: ["channels-catalogue-item-published-v1"],
    },
  ],
  crons: [{ name: "catalogue-publish-tick", service: "catalogue" }],
  secrets: ["STACKRA_AUTH_SIGNING_KEY"],
  migrate: ["node", "stackra-migrate.mjs"],
  scheduler: "in-process",
  // The probe routes' owner: the host app's first member (STA-3274).
  probes: "catalogue",
  // Every member's server entry passes its bundle (round 7).
  bundled: true,
});

/**
 * A golden fixture's body: the text after its header comment and the blank line that ends it.
 *
 * @param name - the fixture's file name in this folder (`compose-roles.fixture.sql`).
 */
export function goldenBody(name: string): string {
  const text = readFileSync(new URL(name, import.meta.url), "utf8");
  return text.slice(text.indexOf("\n\n") + 2);
}
