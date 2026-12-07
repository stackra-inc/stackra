/**
 * Stackra file contract:
 * Purpose: `PollCustomHostnameQuery`, `tenancy.custom_hostname.poll@1`: reads one custom hostname at the provider and
 *          answers where it stands (`pending_ownership`, `pending_certificate`, `active` or `failed`) and the TXT
 *          records still to add (STA-3549). The domains screen calls it until the hostname is active; a host's
 *          scheduled check calls it for each pending hostname.
 * Boundary: a query (the plan's poll step): a read of the provider through the `CustomHostnames` port (driver chosen
 *           by `CustomHostnamesConfig.driver`), so it writes nothing and is safe to repeat; storing the state in the
 *           host's registry is the caller's. Tenant isolation: the hostname's scope (its custom metadata) must be the
 *           call's tenant, else `NotFoundError`, so a tenant never reads or confirms another's hostname; a platform call
 *           (no tenant) reads any. The tenant is the isolation's (`withTenant`) and, when no `CallIsolation` is bound
 *           (so nothing entered it), the pipeline's `ctx.scopeId`: this read touches no row-secured table, so it must
 *           not fail open when the isolation is missing. A provider outage is `CustomHostnamesUnavailableError`
 *           (retryable).
 * Runtime: node
 * Governing contract: ADR 0276 (decisions 3 and 7); ADR 0294 (decisions 2, 3, 16 and 21); ADR 0098; ADR 0239 (tenant
 *                     equality); STA-3549.
 */
import { Query, type QueryContext } from "@stackra/actions";
import { ActorKind } from "@stackra/contracts";
import { NotFoundError } from "@stackra/errors";

import type { CustomHostnames } from "#core/ports/custom-hostnames.port";
import { CustomHostnamePermissions } from "#node/access/custom-hostname.permissions";
import { ACTIVE_TENANT } from "#node/constants/active-tenant.constant";
import type { PollCustomHostnameInput } from "#node/schemas/poll-custom-hostname-input.schema";
import { PollCustomHostnameOutput } from "#node/schemas/poll-custom-hostname-output.schema";

/**
 * Reads one hostname's state; a read, so it is a query and its permission stays L0.
 *
 * @example
 * const { state, records } = await pipeline.execute(PollCustomHostnameQuery, { customHostnameId }, { actor });
 */
export class PollCustomHostnameQuery extends Query({
  key: "custom_hostname.poll",
  permission: CustomHostnamePermissions.poll,
  actors: [ActorKind.User, ActorKind.Agent, ActorKind.Service, ActorKind.Job],
  tool: true,
}) {
  /** The custom-hostname provider. */
  private readonly hostnames: CustomHostnames;

  /**
   * @param hostnames - the custom-hostname provider.
   */
  constructor(hostnames: CustomHostnames) {
    super();
    this.hostnames = hostnames;
  }

  /**
   * Reads the hostname and answers its state and remaining records.
   *
   * @param input - the provider id of the hostname to read.
   * @param ctx - the call's context; its `scopeId` is the tenant when no isolation entered one.
   * @throws NotFoundError when the provider has no such hostname, or it belongs to another tenant.
   * @throws CustomHostnamesUnavailableError when the provider cannot be reached.
   */
  async handle(
    input: PollCustomHostnameInput,
    ctx: QueryContext,
  ): Promise<PollCustomHostnameOutput> {
    const hostname = await this.hostnames.get(input.customHostnameId);
    // the isolation's tenant first; the call's own tenant when no isolation ran, so a missing driver never fails open
    const tenant = ACTIVE_TENANT.getStore() ?? ctx.scopeId;
    if (hostname === undefined || (tenant !== undefined && hostname.scopeId !== tenant))
      throw NotFoundError.create();
    return PollCustomHostnameOutput.create({
      customHostnameId: hostname.id,
      hostname: hostname.hostname,
      state: hostname.state,
      records: hostname.records.map((record) => ({ ...record })),
    });
  }
}
