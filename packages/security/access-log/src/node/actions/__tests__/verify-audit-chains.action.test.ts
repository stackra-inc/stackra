/**
 * Stackra file contract:
 * Purpose: unit tests of `VerifyAuditChainsAction` (STA-3977 F1): a system-only nightly per-tenant job that verifies
 *          the tenant's whole access chain and audit chain page by page, counting the links; a broken chain (including
 *          a break at the join between two pages, and a keyed link whose key is not configured) is logged as
 *          `audit_chain_broken` at error level and refused with `AuditChainBrokenError`.
 * Boundary: test only; the tables are in-memory stand-ins that answer `find` by sequence, page by page, as a
 *           repository does; the chains are built with the package's own link functions.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0212 (decision 3, amendment of 2026-12-09); ADR 0305 (rule 28);
 *                     STA-3977.
 */
import type { AuditEntry } from "@stackra/actions/contracts";
import { fakeActionContext } from "@stackra/actions/testing";
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { kindOf } from "@stackra/container";
import { ActorKind, ApiArea } from "@stackra/contracts";
import type { Logger } from "@stackra/contracts";
import type { Repository } from "@stackra/database";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { AccessLogConfig } from "#config/access-log.config";
import type { AuditLink } from "#contracts/types/audit-link.type";
import { AUDIT_CHAIN_BROKEN } from "#core/constants/audit-chain-broken.constant";
import { AuditChainBrokenError } from "#core/errors/audit-chain-broken.error";
import { chainKeyOf } from "#core/functions/chain-key-of.function";
import { linkAuditEntry } from "#core/functions/link-audit-entry.function";
import { VerifyAuditChainsAction } from "#node/actions/verify-audit-chains.action";
import type { AccessLogEntry } from "#node/models/access-log-entry.model";
import type { AuditLogEntry } from "#node/models/audit-log-entry.model";
import { VerifyAuditChainsInput } from "#node/schemas/verify-audit-chains-input.schema";

/** A 43-character chain key. */
const KEY = "c".repeat(43);

/** The entry of call `callId`. */
const entryOf = (callId: string): AuditEntry => ({
  call: {
    callId,
    type: class {},
    kind: "action",
    key: "orders.order.create@1",
    actor: { kind: ActorKind.Service, id: "svc_commerce", scopeId: "scp_acme" },
    area: ApiArea.App,
  },
  at: new Date("2026-12-09T09:00:00Z"),
  outcome: "ok",
  fields: {},
});

/** An audit chain of `count` links, signed with `KEY` when `keyed`. */
async function auditChain(count: number, keyed = true): Promise<AuditLink[]> {
  const key = keyed ? await chainKeyOf(KEY) : undefined;
  const links: AuditLink[] = [];
  for (let index = 1; index <= count; index++)
    links.push(await linkAuditEntry(entryOf(`call_${index}`), links.at(-1), key));
  return links;
}

/** A table over `rows` that answers each page as a repository does. */
function tableOf<L extends { readonly sequence: number }>(rows: readonly L[]) {
  return {
    find: vi.fn(async (where: { sequence: { $gt: number } }, options: { limit: number }) =>
      rows.filter((row) => row.sequence > where.sequence.$gt).slice(0, options.limit),
    ),
  };
}

/** The action over the two chains, with the chain key in its secrets. */
function actionWith(audit: readonly AuditLink[], keyed = true) {
  const secrets = new (class extends SecretStore {
    get(name: string): string | undefined {
      return keyed && name === "STACKRA_AUDIT_CHAIN_KEY" ? KEY : undefined;
    }
  })();
  const logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  const auditTable = tableOf(audit);
  const action = new VerifyAuditChainsAction(
    tableOf([]) as unknown as Repository<AccessLogEntry>,
    auditTable as unknown as Repository<AuditLogEntry>,
    buildConfig(AccessLogConfig, { secrets }),
    logger as unknown as Logger,
  );
  return { action, logger, auditTable };
}

/** A fixed context in tenant `scp_acme`. */
const context = () => fakeActionContext({ scopeId: "scp_acme" } as never);

describe("VerifyAuditChainsAction", () => {
  it("is a system-only job, unique per tenant, on a nightly per-tenant cron after the purges", () => {
    const options = kindOf(VerifyAuditChainsAction)?.options;
    expect(options?.["key"]).toBe("audit_log_entry.verify");
    expect(options?.["actors"]).toEqual([ActorKind.System]);
    expect(options?.["job"]).toEqual({
      unique: true,
      timeout: "30m",
      cron: { schedule: "15 4 * * *", perScope: true },
    });
  });

  it("verifies a whole keyed chain across pages and counts its links", async () => {
    const { action, auditTable } = actionWith(await auditChain(1001));
    const output = await action.handle(VerifyAuditChainsInput.create({}), context());
    expect(output).toMatchObject({ accessLinks: 0, auditLinks: 1001 });
    expect(auditTable.find).toHaveBeenCalledTimes(2);
  });

  it("refuses and logs an edited link, also one at the join between two pages", async () => {
    const links = await auditChain(1002);
    const edited = links.map((link) =>
      link.sequence === 1001 ? { ...link, outcome: "refused" as const } : link,
    );
    const { action, logger } = actionWith(edited);
    const refusal = await action
      .handle(VerifyAuditChainsInput.create({}), context())
      .catch((error: unknown) => error);
    expect(refusal).toBeInstanceOf(AuditChainBrokenError);
    expect(refusal).toMatchObject({ chain: "audit", sequence: 1001 });
    expect(logger.error).toHaveBeenCalledWith(
      AUDIT_CHAIN_BROKEN,
      expect.objectContaining({ chain: "audit", sequence: 1001 }),
    );
  });

  it("refuses a keyed chain when its key is not configured", async () => {
    const { action } = actionWith(await auditChain(2), false);
    await expect(
      action.handle(VerifyAuditChainsInput.create({}), context()),
    ).rejects.toBeInstanceOf(AuditChainBrokenError);
  });
});
