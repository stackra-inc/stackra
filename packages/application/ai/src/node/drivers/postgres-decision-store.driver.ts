/**
 * Stackra file contract:
 * Purpose: `PostgresDecisionStoreDriver`, the shared `DecisionStore` on the ADR 0100 tables: each binding lives beside
 *          its approval in `ai.run_approvals` (migration 0007), so every server instance finds it, and `claim` uses a
 *          token once across all of them with one conditional `update … where claimed_at is null`, whose count says
 *          which press won.
 * Boundary: a driver over the approvals repository, under the tenant's row-level security like the other Postgres
 *           stores (the host runs each call in the caller's tenant session). The binding holds ids, a hash, the asker
 *           and the approvers, never preview text: the decision service shows the preview again from the host's
 *           policy. A binding is written once, on the approval the runtime recorded when the run parked.
 * Runtime: node
 * Governing contract: ADR 0538 (decision 24, amendment of 2026-12-05); ADR 0100 (decision 9); ADR 0399.
 */
import { Driver } from "@stackra/container";
import type { Json } from "@stackra/contracts";
import type { Repository } from "@stackra/database";

import { DecisionStore } from "#contracts/ports/decision-store.port";
import type { DecisionBinding } from "#contracts/types/decision-binding.type";
import type { RunApproval } from "#node/models/run-approval.model";

/** A stored row as the port's binding, `undefined` when it holds none. */
function bindingOf(row: RunApproval | null): DecisionBinding | undefined {
  if (row === null || row.binding === null) return undefined;
  return row.binding as unknown as DecisionBinding;
}

/**
 * Keeps decision bindings beside their approvals.
 *
 * @example
 * const decisions = new PostgresDecisionStoreDriver(approvals);
 * if (await decisions.claim(token)) await runtime.resume(runId, { approvalId: token, granted: true });
 */
export class PostgresDecisionStoreDriver extends Driver(DecisionStore) {
  /** The approvals. */
  private readonly approvals: Repository<RunApproval>;

  /**
   * @param approvals - the `ai.run_approvals` repository.
   */
  constructor(approvals: Repository<RunApproval>) {
    super();
    this.approvals = approvals;
  }

  /** Implements `DecisionStore.put`, documented there: written once, on the parked approval. */
  async put(binding: DecisionBinding): Promise<void> {
    const { preview: _preview, ...request } = binding.request;
    await this.approvals.updateWhere(
      { approvalId: binding.request.token, binding: null } as never,
      {
        binding: { ...binding, request } as unknown as Json,
        threadId: binding.threadId,
        expiresAt: new Date(binding.expiresAt),
      } as never,
    );
  }

  /** Implements `DecisionStore.get`, documented there. */
  async get(token: string): Promise<DecisionBinding | undefined> {
    return bindingOf(
      (await this.approvals.findOne({ approvalId: token } as never)) as RunApproval | null,
    );
  }

  /** Implements `DecisionStore.claim`, documented there: one conditional update; its count says who won. */
  async claim(token: string): Promise<boolean> {
    const changed = await this.approvals.updateWhere(
      { approvalId: token, claimedAt: null, binding: { $ne: null } } as never,
      { claimedAt: new Date() } as never,
    );
    return changed === 1;
  }

  /** Implements `DecisionStore.isUsed`, documented there. */
  async isUsed(token: string): Promise<boolean> {
    const row = (await this.approvals.findOne({
      approvalId: token,
    } as never)) as RunApproval | null;
    return row?.claimedAt !== null && row?.claimedAt !== undefined;
  }

  /** Implements `DecisionStore.forThread`, documented there. */
  async forThread(threadId: string): Promise<readonly DecisionBinding[]> {
    const rows = (await this.approvals.find(
      { threadId, claimedAt: null, binding: { $ne: null } } as never,
      { orderBy: { createdAt: "asc" } } as never,
    )) as RunApproval[];
    return rows.flatMap((row) => bindingOf(row) ?? []);
  }

  /** Implements `DecisionStore.forget`, documented there. */
  async forget(threadId: string): Promise<void> {
    await this.approvals.updateWhere(
      { threadId } as never,
      { binding: null, threadId: null, expiresAt: null, claimedAt: null } as never,
    );
  }
}
