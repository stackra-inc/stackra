/**
 * Stackra file contract:
 * Purpose: unit tests of `emitEncoreDatabase` (the connection string guarded by `isHostedService` where the member
 *          declares @stackra/app, STA-3273): a service with a model gets one `SQLDatabase` named after the member,
 *          its migrations `./migrations` beside it (the compiled files gen copies there), providing its url to `#stackra/boot`; a package, an app or a service without a database
 *          gets no file.
 * Boundary: test only; runs on the IR fixtures.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0238; ADR 0159; stackra-250.
 */
import { describe, expect, it } from "@stackra/testing";

import { buildManifest } from "#core/functions/build-manifest.function";
import { emitEncoreDatabase } from "#core/functions/emit-encore-database.function";
import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { LOYALTY_KIT_IR } from "#core/__tests__/fixtures/loyalty-kit-ir.fixture";
import { WEB_APP_IR } from "#core/__tests__/fixtures/web-app-ir.fixture";

describe("emitEncoreDatabase", () => {
  it("declares the service's database over the compiled migrations", () => {
    const file = emitEncoreDatabase(COMMERCE_IR);
    expect(file?.path).toBe("stackra-encore/commerce/database.ts");
    expect(file?.content).toContain('import { SQLDatabase } from "encore.dev/storage/sqldb";');
    expect(file?.content).toContain(
      [
        'export const database = new SQLDatabase("commerce", {',
        '  migrations: { path: "./migrations" },',
        "});",
      ].join("\n"),
    );
    expect(file?.content).toContain('import { provideDatabaseUrl } from "@stackra/database/node";');
    expect(file?.content).toContain("provideDatabaseUrl(database.connectionString);");
  });

  it("provides the connection string only where this process hosts the member, with @stackra/app (STA-3273)", () => {
    const content =
      emitEncoreDatabase({ ...COMMERCE_IR, packages: ["@stackra/app"] })?.content ?? "";
    expect(content).toContain('import { isHostedService } from "@stackra/app/server";');
    expect(content).toContain(
      `if (isHostedService(${JSON.stringify(COMMERCE_IR.member)})) provideDatabaseUrl(database.connectionString);`,
    );
  });

  it("names the database in snake case", () => {
    expect(emitEncoreDatabase({ ...COMMERCE_IR, member: "order-desk" })?.content).toContain(
      'new SQLDatabase("order_desk", {',
    );
  });

  it("names the database as the manifest locks or adopts it (STA-2933)", () => {
    const ir = { ...COMMERCE_IR, encore: { database: "orders" } };
    expect(emitEncoreDatabase(ir, buildManifest(ir).manifest)?.content).toContain(
      'new SQLDatabase("orders", {',
    );
    expect(emitEncoreDatabase(COMMERCE_IR, buildManifest(COMMERCE_IR).manifest)?.content).toContain(
      'new SQLDatabase("commerce", {',
    );
  });

  it("writes nothing for a package, an app or a service without a database", () => {
    expect(emitEncoreDatabase(LOYALTY_KIT_IR)).toBeUndefined();
    expect(emitEncoreDatabase(WEB_APP_IR)).toBeUndefined();
    expect(emitEncoreDatabase({ ...COMMERCE_IR, classes: [] })).toBeUndefined();
  });
});
