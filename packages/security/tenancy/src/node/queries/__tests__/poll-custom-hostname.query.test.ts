/**
 * Stackra file contract:
 * Purpose: unit tests of `PollCustomHostnameQuery` (STA-3549): `custom_hostname.poll` under its L0 permission for a
 *          person, an agent, a service or a job, as a tool; it answers the hostname's state and remaining records; in a
 *          tenant's call another tenant's hostname or a missing one is `NotFoundError`; a platform call reads any; with
 *          no isolation entered, the call's own tenant (`ctx.scopeId`) still keeps another tenant's hostname hidden.
 * Boundary: test only; the action runs over `MemoryCustomHostnamesDriver`, and the call's tenant is set through the
 *           tenancy storage the pipeline fills.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0276; ADR 0239; STA-3549.
 */
import type { QueryContext } from "@stackra/actions";
import { kindOf } from "@stackra/container";
import { ActorKind, type PublicId } from "@stackra/contracts";
import { NotFoundError } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { MemoryCustomHostnamesDriver } from "#core/drivers/memory-custom-hostnames.driver";
import { CustomHostnameState } from "#core/enums/custom-hostname-state.enum";
import { CustomHostnamePermissions } from "#node/access/custom-hostname.permissions";
import { PollCustomHostnameQuery } from "#node/queries/poll-custom-hostname.query";
import { ACTIVE_TENANT } from "#node/constants/active-tenant.constant";
import { PollCustomHostnameInput } from "#node/schemas/poll-custom-hostname-input.schema";

const tenantA = "scp_01ja0000000000000000000001" as PublicId<"scp">;
const tenantB = "scp_01ja0000000000000000000002" as PublicId<"scp">;

/** The query context of a call in `scopeId`, or of a platform call; the query reads only `scopeId`. */
const contextIn = (scopeId?: PublicId<"scp">): QueryContext =>
  (scopeId === undefined ? {} : { scopeId }) as QueryContext;

describe("PollCustomHostnameQuery", () => {
  it("is custom_hostname.poll under its L0 permission, as a tool", () => {
    expect(kindOf(PollCustomHostnameQuery)?.options).toMatchObject({
      key: "custom_hostname.poll",
      permission: CustomHostnamePermissions.poll,
      actors: [ActorKind.User, ActorKind.Agent, ActorKind.Service, ActorKind.Job],
      tool: true,
    });
  });

  it("answers the state and the records still to add in the hostname's own tenant", async () => {
    const hostnames = new MemoryCustomHostnamesDriver();
    const { id } = await hostnames.create({ hostname: "shop.acme.example", scopeId: tenantA });
    hostnames.settle(id, CustomHostnameState.PendingCertificate);
    const action = new PollCustomHostnameQuery(hostnames);

    const output = await ACTIVE_TENANT.run(tenantA, () =>
      action.handle(PollCustomHostnameInput.create({ customHostnameId: id }), contextIn(tenantA)),
    );

    expect(output).toMatchObject({
      customHostnameId: id,
      hostname: "shop.acme.example",
      state: CustomHostnameState.PendingCertificate,
    });
    expect(output.records.map((record) => record.purpose)).toEqual(["ownership", "certificate"]);
  });

  it("answers NotFoundError for another tenant's or a missing hostname, and reads any in a platform call", async () => {
    const hostnames = new MemoryCustomHostnamesDriver();
    const { id } = await hostnames.create({ hostname: "shop.acme.example", scopeId: tenantA });
    const action = new PollCustomHostnameQuery(hostnames);
    const poll = (customHostnameId: string) =>
      action.handle(PollCustomHostnameInput.create({ customHostnameId }), contextIn());

    await expect(ACTIVE_TENANT.run(tenantB, () => poll(id))).rejects.toBeInstanceOf(NotFoundError);
    await expect(ACTIVE_TENANT.run(tenantA, () => poll("mem_9"))).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect((await poll(id)).state).toBe(CustomHostnameState.PendingOwnership);
  });

  it("keeps another tenant's hostname hidden when no isolation entered a tenant", async () => {
    const hostnames = new MemoryCustomHostnamesDriver();
    const { id } = await hostnames.create({ hostname: "shop.acme.example", scopeId: tenantA });
    const action = new PollCustomHostnameQuery(hostnames);
    const input = PollCustomHostnameInput.create({ customHostnameId: id });

    await expect(action.handle(input, contextIn(tenantB))).rejects.toBeInstanceOf(NotFoundError);
    expect((await action.handle(input, contextIn(tenantA))).hostname).toBe("shop.acme.example");
  });
});
