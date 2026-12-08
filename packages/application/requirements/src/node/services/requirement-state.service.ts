/**
 * Stackra file contract:
 * Purpose: `RequirementStateService`, the one writer of a scope's requirement progress: it loads or creates the state
 *          row, moves its status by the rules (`canMoveTo`, dependencies, answer and check preconditions), records the
 *          attested answer, the check result, the support conversation and the reminder, writes one append-only audit
 *          entry per change and records `requirement.status_changed` on every status move.
 * Boundary: runs inside the caller's transaction and scope (row-level security keeps it to the scope's rows); events
 *           reach the outbox when the unit of work flushes, so a rolled-back change emits nothing. `CrudService`
 *           supplies the reads. Never called with a scope id from input: the scope is the call's.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 13, 16 and 27); ADR 0141; STA-3735 ("per-scope requirement status (not
 *                     started, in progress, waiting on store, done), with an audit trail").
 */
import { SortDirection } from "@stackra/contracts";
import { CrudService, type Repository } from "@stackra/database";

import type { RequirementAuditKind } from "#contracts/enums/requirement-audit-kind.enum";
import type { RequirementStatus } from "#contracts/enums/requirement-status.enum";
import type { CheckOutcome } from "#contracts/types/check-outcome.type";
import type { RequirementDefinition } from "#contracts/types/requirement-definition.type";
import { CHECK_MESSAGES } from "#core/constants/check-messages.constant";
import { RequirementBlockedError } from "#core/errors/requirement-blocked.error";
import { RequirementMoveRefusedError } from "#core/errors/requirement-move-refused.error";
import { blockedByOf } from "#core/functions/blocked-by-of.function";
import { canMoveTo } from "#core/functions/can-move-to.function";
import type { ProgressSnapshot } from "#core/types/progress-snapshot.type";
import { RequirementStatusChanged } from "#node/events/requirement-status-changed.event";
import type { RequirementAuditEntry } from "#node/models/requirement-audit-entry.model";
import type { RequirementState } from "#node/models/requirement-state.model";
import type { ChangeContext } from "#node/types/change-context.type";

/**
 * The write side of the Requirements Center.
 *
 * @example
 * const state = await this.states.loadOrCreate("duns_number", change);
 * await this.states.transition(state, definition, "in_progress", "started", null, change, statuses);
 */
export class RequirementStateService extends CrudService<RequirementState> {
  /** The audit trail. */
  private readonly audits: Repository<RequirementAuditEntry>;

  /**
   * @param audits - the append-only audit entries.
   */
  constructor(audits: Repository<RequirementAuditEntry>) {
    super();
    this.audits = audits;
  }

  /** The isomorphic view of a state row, which the checklist, gate and stuck functions read. */
  snapshotOf(state: RequirementState): ProgressSnapshot {
    return {
      requirementId: state.requirementId,
      status: state.status,
      answer: state.answer,
      lastCheck:
        state.lastCheckPassed === null || state.lastCheckCode === null || state.lastCheckAt === null
          ? null
          : {
              passed: state.lastCheckPassed,
              code: state.lastCheckCode,
              message: CHECK_MESSAGES[state.lastCheckCode] ?? null,
              at: state.lastCheckAt,
            },
      supportConversationId: state.supportConversationId,
      statusSince: state.statusSince,
      // The member's last activity, not the row's `updatedAt`: a reminder touches the row but is not activity.
      updatedAt: state.activityAt,
    };
  }

  /** Every state row of the running scope, as snapshots. */
  async snapshots(): Promise<ProgressSnapshot[]> {
    const rows = await this.find({});
    return rows.map((row) => this.snapshotOf(row));
  }

  /** Each requirement's status in the running scope, for dependency checks. */
  async statuses(): Promise<Map<string, RequirementStatus>> {
    const rows = await this.find({});
    return new Map(rows.map((row) => [row.requirementId, row.status]));
  }

  /** Each requirement's recorded answer in the running scope (the seller check reads the legal name from it). */
  async answers(): Promise<Map<string, string | null>> {
    const rows = await this.find({});
    return new Map(rows.map((row) => [row.requirementId, row.answer]));
  }

  /** The scope's row for `requirementId`, created as not started when there is none yet. */
  async loadOrCreate(requirementId: string, change: ChangeContext): Promise<RequirementState> {
    const existing = await this.findOne({ requirementId });
    if (existing !== null) return existing;
    return this.create({
      requirementId,
      statusSince: change.at,
      activityAt: change.at,
      catalogueVersion: change.catalogueVersion,
    });
  }

  /**
   * Moves `state` to `to`, after the rules: an allowed move, no open dependency when starting or completing, an
   * answer for an attested requirement and a passed check for an automatic one when completing. Writes the audit entry
   * and records the status event.
   *
   * @throws RequirementMoveRefusedError when the move or its precondition is refused.
   * @throws RequirementBlockedError when a dependency is not done.
   */
  async transition(
    state: RequirementState,
    definition: RequirementDefinition,
    to: RequirementStatus,
    kind: RequirementAuditKind,
    detail: string | null,
    change: ChangeContext,
    statuses: ReadonlyMap<string, RequirementStatus>,
  ): Promise<void> {
    const from = state.status;
    const refuse = (reason: string): never => {
      throw RequirementMoveRefusedError.create({
        requirementId: state.requirementId,
        from,
        to,
        reason,
      });
    };
    if (!canMoveTo(from, to)) refuse("move_not_allowed");
    // Starting and completing both wait on the dependencies; moving between in progress and waiting does not.
    if (from === "not_started" || to === "done") {
      const blockedBy = blockedByOf(definition, statuses);
      if (blockedBy.length > 0) {
        throw RequirementBlockedError.create({ requirementId: state.requirementId, blockedBy });
      }
    }
    if (to === "done") {
      if (definition.check.kind === "attested" && state.answer === null) refuse("answer_missing");
      if (definition.check.kind === "automatic" && state.lastCheckPassed !== true) {
        refuse("check_not_passed");
      }
    }
    state.status = to;
    state.statusSince = change.at;
    state.activityAt = change.at;
    state.catalogueVersion = change.catalogueVersion;
    state.record(
      RequirementStatusChanged.create({
        requirementId: state.requirementId,
        from,
        to,
        at: change.at.toISOString(),
      }),
    );
    this.audit(state, kind, from, to, detail, change);
  }

  /** Records an attested answer (already validated by `checkAnswer`) and its audit entry; the status is unchanged. */
  attest(state: RequirementState, answer: string, change: ChangeContext): void {
    state.answer = answer;
    state.activityAt = change.at;
    state.catalogueVersion = change.catalogueVersion;
    this.audit(state, "attested", null, null, answer, change);
  }

  /** Records an automatic check's outcome on the state and in the trail; the caller moves the status. */
  recordCheck(state: RequirementState, outcome: CheckOutcome, change: ChangeContext): void {
    state.lastCheckPassed = outcome.passed;
    state.lastCheckCode = outcome.code;
    state.lastCheckAt = change.at;
    state.activityAt = change.at;
    state.catalogueVersion = change.catalogueVersion;
    this.audit(
      state,
      outcome.passed ? "check_passed" : "check_failed",
      null,
      null,
      outcome.code,
      change,
    );
  }

  /** Links the support conversation and records the request in the trail. */
  linkSupport(state: RequirementState, conversationId: string, change: ChangeContext): void {
    state.supportConversationId = conversationId;
    state.activityAt = change.at;
    this.audit(state, "support_requested", null, null, conversationId, change);
  }

  /** Marks a reminder sent and records it in the trail. */
  markReminded(state: RequirementState, change: ChangeContext): void {
    state.remindedAt = change.at;
    this.audit(state, "reminded", null, null, null, change);
  }

  /** The trail of one requirement in the running scope, newest first. */
  history(requirementId: string): Promise<RequirementAuditEntry[]> {
    return this.audits.find({ requirementId }, { orderBy: { at: SortDirection.Desc } });
  }

  /** Writes one audit entry in the caller's unit of work. */
  private audit(
    state: RequirementState,
    kind: RequirementAuditKind,
    fromStatus: RequirementStatus | null,
    toStatus: RequirementStatus | null,
    detail: string | null,
    change: ChangeContext,
  ): void {
    this.audits.create({
      requirementId: state.requirementId,
      kind,
      fromStatus,
      toStatus,
      detail: detail === null ? null : detail.slice(0, 1000),
      actorId: change.actorId,
      at: change.at,
      catalogueVersion: change.catalogueVersion,
    });
  }
}
