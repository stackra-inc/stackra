/**
 * Stackra file contract:
 * Purpose: tests of a product's own driver of a tenant store (ADR 0541, amendment of 2026-12-09; STA-4009): with
 *          @stackra/tenancy's `TenantTokens` row (`memory`, selected by `config:tenancy.tenant_stores.tokens`) and a
 *          product's row of its own driver (`records_scope_tokens`, as Figentra OS ships it) merged, the container
 *          picks the product's driver when `tokens` names it, still picks `memory` by default, and refuses a misspelt
 *          name at boot with `UnresolvedPortError` listing every driver of the merged table; a deployed environment
 *          still refuses `memory` in config, before the container runs.
 * Boundary: test only. The two wirings stand in for the rows gen writes into the package's and the product's
 *           `#stackra/wiring`; the product driver is a subclass of the memory driver, since only its name matters here.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0541 (decision 5;
 *                     amendment of 2026-12-09); ADR 0294 (decisions 4, 16 and 26); STA-4009.
 */
import { buildConfig, ConfigInvalidError } from "@stackra/config";
import {
  Container,
  type DriverName,
  type Token,
  UnresolvedPortError,
  type Wiring,
} from "@stackra/container";
import { describe, expect, it } from "@stackra/testing";

import { TenantStoresConfig } from "#config/tenant-stores.config";
import { MemoryTenantTokensDriver } from "#core/drivers/memory-tenant-tokens.driver";
import { TenantTokens } from "#core/ports/tenant-tokens.port";

/** A product's own durable `TenantTokens` driver, named `records_scope_tokens` by its file (Figentra OS's). */
class ProductRecordsTokens extends MemoryTenantTokensDriver {}

/** The package's row: its own driver and the config field that selects one (gen writes it into the package wiring). */
const tenancyWiring: Wiring = {
  member: "tenancy",
  config: [{ key: "tenancy.tenant_stores", provide: TenantStoresConfig }],
  drivers: [
    {
      port: TenantTokens,
      key: "tenancy.TenantTokens",
      selectedBy: "config:tenancy.tenant_stores.tokens",
      candidates: { memory: () => Promise.resolve(MemoryTenantTokensDriver) },
    },
  ],
};

/** The product's row: its own driver of the same port, which the container merges into the package's table. */
const productWiring: Wiring = {
  member: "product",
  drivers: [
    {
      port: TenantTokens,
      key: "tenancy.TenantTokens",
      candidates: { records_scope_tokens: () => Promise.resolve(ProductRecordsTokens) },
    },
  ],
};

/** A container over both rows, with `tokens` set to `tokens` (`memory` when unset). */
async function boot(tokens?: string): Promise<Container> {
  const config = buildConfig(TenantStoresConfig, {
    values: tokens === undefined ? {} : { tokens: tokens as DriverName<TenantTokens> },
  });
  const overrides = new Map<Token, object>([[TenantStoresConfig, config]]);
  return Container.create([tenancyWiring, productWiring], { overrides });
}

describe("a product's own tenant store driver (ADR 0541, amendment of 2026-12-09)", () => {
  it("is picked when the store's field names it", async () => {
    const container = await boot("records_scope_tokens");
    expect(container.get(TenantTokens)).toBeInstanceOf(ProductRecordsTokens);
  });

  it("leaves the package's default in place when nothing names it", async () => {
    const container = await boot();
    const tokens = container.get(TenantTokens);
    expect(tokens).toBeInstanceOf(MemoryTenantTokensDriver);
    expect(tokens).not.toBeInstanceOf(ProductRecordsTokens);
  });

  it("refuses a misspelt name at boot, listing every driver of the merged table", async () => {
    await expect(boot("records_scope_tokns")).rejects.toThrow(UnresolvedPortError);
    await expect(boot("records_scope_tokns")).rejects.toThrow(
      /config:tenancy\.tenant_stores\.tokens is "records_scope_tokns", but its drivers are memory, records_scope_tokens/,
    );
  });

  it("still refuses memory in a deployed environment, before the container runs", () => {
    expect(() =>
      buildConfig(TenantStoresConfig, {
        env: { STACKRA_ENVIRONMENT: "production" },
        values: { tokens: "records_scope_tokens" as DriverName<TenantTokens> },
      }),
    ).toThrow(ConfigInvalidError);
  });
});
