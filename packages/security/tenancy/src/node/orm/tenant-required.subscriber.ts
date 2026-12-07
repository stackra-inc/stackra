/**
 * Stackra file contract:
 * Purpose: `TenantRequiredSubscriber`, the ORM subscriber that refuses the flush of a new `BelongsToTenant` row written
 *          with no tenant: a platform call (an actor with no tenant, such as `stackra dev token --platform`) creating a
 *          tenant-owned row gets `TenantRequiredError` (`tenant_required`, HTTP 412) instead of the ORM's own
 *          `ValidationError` on the unset `tenantId`, which a served call answered as a 500 (STA-2829).
 * Boundary: passed as one of `DatabaseOptions.subscribers` (the generated boot adds it to a service that runs
 *           `@stackra/tenancy`). It reads the new row only: a row whose model has the `belongs_to_tenant` trait and
 *           whose `tenantId` is unset or empty is refused at `beforeCreate`, which the ORM runs before it checks
 *           required fields and before any statement is sent, so the flush writes nothing. A row with a tenant passes,
 *           whichever tenant it names: the table's policy (`WITH CHECK` on `tenant_id`) refuses another tenant's id.
 *           Updates, removals, `BelongsToTenantOrPlatform` rows (a null tenant is their platform row) and native
 *           statements are not its concern. It decides nothing about the caller: the tenant comes only from
 *           `withTenant`.
 * Runtime: node
 * Governing contract: ADR 0096 (decision 4: traits run as ORM subscribers); ADR 0239 (decision 1); ADR 0210 (decision
 *                     3: one tenant context); ADR 0140 (envelope and kinds); STA-2829.
 */
import { traitsOf } from "@stackra/model";

import { TenantRequiredError } from "#core/index";

/**
 * Refuses a new tenant-owned row with no tenant.
 * @example
 * const database = await PostgresDatabaseDriver.connect({ url, subscribers: [new TenantRequiredSubscriber()] });
 */
export class TenantRequiredSubscriber {
  /**
   * The ORM's `beforeCreate`.
   * @throws TenantRequiredError when a `BelongsToTenant` row is created with no `tenantId`.
   */
  beforeCreate({
    entity,
    meta,
  }: {
    readonly entity: object;
    readonly meta: { readonly class: object };
  }): void {
    if (!traitsOf(meta.class).some((trait) => trait.name === "belongs_to_tenant")) return;
    const tenantId = (entity as { readonly tenantId?: unknown }).tenantId;
    if (typeof tenantId === "string" && tenantId !== "") return;
    throw TenantRequiredError.create();
  }
}
