/**
 * Stackra file contract:
 * Purpose: the conversion test of adopted Encore names (STA-2933): the `adopted-encore-names` golden fixture is the
 *          `service` fixture's shop converted from a hand-written Encore app (`legacy-encore.ts.golden`, the "before"),
 *          with that app's names adopted in `defineService({ encore })`. The generated Encore app (the "after", the
 *          fixture's committed expected tree that `golden.test.ts` holds gen to) declares exactly the same service,
 *          database, topic, subscription and CronJob names and serves the same routes, and its manifest locks each
 *          one as adopted. The one addition is the app's probe routes (`GET /healthz`, `GET /readyz`), which gen
 *          writes into the app's probe-owning service and the hand-written app never had (STA-3274).
 * Boundary: test only; reads `__golden__/adopted-encore-names/` (the legacy app and the expected tree) and runs
 *           nothing: `golden.test.ts` proves the expected tree is what gen writes.
 * Runtime: node (vitest)
 * Governing contract: STA-2933; STA-1320 (the golden fixtures); ADR 0294 (decisions 20 and 22); ADR 0022 (test
 *                     placement); ADR 0091 (amendment of 2026-12-05: the probe routes, STA-3274).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

/** The fixture folder. */
const FIXTURE = fileURLToPath(
  new URL("../../../__golden__/adopted-encore-names/", import.meta.url),
);

/** The generated Encore service folder of the converted shop, in the expected engine root (ADR 0091, 2026-12-09). */
const GENERATED = join(FIXTURE, "expected/.engine/services/shop/stackra-encore/shop");

/** Each Encore declaration's name, as `<kind> <name>`, and each route, as `route <method> <path>`. */
const DECLARATIONS: readonly (readonly [string, RegExp])[] = [
  ["service", /new Service\("([^"]+)"/g],
  ["database", /new SQLDatabase\("([^"]+)"/g],
  ["topic", /new Topic<[^>]+>\("([^"]+)"/g],
  ["subscription", /new Subscription\(\w+, "([^"]+)"/g],
  ["cron", /new CronJob\("([^"]+)"/g],
];

/** The probe routes gen adds to the converted shop, the app's only service (STA-3274), as `encoreNamesIn` writes them. */
const PROBE_ROUTES = ["route GET /healthz", "route GET /readyz"];

/** The names and routes Encore reads from a source text, sorted. */
function encoreNamesIn(source: string): string[] {
  const names = DECLARATIONS.flatMap(([kind, pattern]) =>
    [...source.matchAll(pattern)].map((match) => `${kind} ${match[1] ?? ""}`),
  );
  const routes = [...source.matchAll(/\{ method: "([A-Z*]+)", path: "([^"]+)", expose: true/g)].map(
    (match) => `route ${match[1] ?? ""} ${match[2] ?? ""}`,
  );
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  return [...names, ...routes].sort();
}

describe("adopted Encore names (STA-2933)", () => {
  const before = encoreNamesIn(readFileSync(join(FIXTURE, "legacy-encore.ts.golden"), "utf8"));
  const after = encoreNamesIn(
    readdirSync(GENERATED)
      .filter((file) => file.endsWith(".ts.golden"))
      .map((file) => readFileSync(join(GENERATED, file), "utf8"))
      .join("\n"),
  );

  it("declares every resource name and route of the hand-written app, and no other but the probe routes", () => {
    expect(before).toEqual([
      "cron orders-schedules",
      "database orders",
      "route PUT /shop/orders/:orderId/cancel",
      "service orders",
      "subscription ship-on-order-paid",
      "topic order-paid",
    ]);
    // The converted app serves the hand-written app's routes and, as the app's only service, the two probe routes.
    expect(after.filter((name) => !PROBE_ROUTES.includes(name))).toEqual(before);
    expect(after).toEqual(expect.arrayContaining(PROBE_ROUTES));
  });

  it("locks each adopted name in the manifest", () => {
    const manifest = JSON.parse(
      readFileSync(join(FIXTURE, "expected/services/shop/stackra.manifest.json.golden"), "utf8"),
    ) as {
      readonly encore: {
        readonly paths?: { readonly prefix: string };
        readonly resources: readonly { kind: string; name: string; adopted?: true }[];
      };
    };
    expect(manifest.encore.paths).toEqual({ prefix: "/shop" });
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    const locked = manifest.encore.resources.map((row) => `${row.kind} ${row.name}`).sort();
    expect(locked).toEqual(before.filter((name) => !name.startsWith("route ")));
    expect(manifest.encore.resources.every((row) => row.adopted === true)).toBe(true);
  });
});
