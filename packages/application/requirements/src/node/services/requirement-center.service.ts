/**
 * Stackra file contract:
 * Purpose: `RequirementCenterService`, what each Requirements Center action does: start, attest, mark waiting,
 *          complete, run the automatic check, contact support, and the daily reminders and queue refresh. It resolves
 *          the requirement in the catalogue, loads or creates the scope's state, applies the change through
 *          `RequirementStateService` (rules, audit, events) and refreshes the staff queue row.
 * Boundary: runs inside the caller's transaction and scope; the scope id written to the queue is the state row's
 *           (`tenantId`, filled from the call), never input. Every write is idempotent where repeating it means
 *           nothing (starting a started requirement, completing a done one), so a retried call changes nothing.
 * Runtime: node
 * Governing contract: ADR 0098 (actions are the unit); STA-3735.
 */
import { Service } from "@stackra/container";
import type { SettingsReader } from "@stackra/settings";

import type { RequirementStatus } from "#contracts/enums/requirement-status.enum";
import type { SupportDesk } from "#contracts/ports/support-desk.port";
import type { RequirementDefinition } from "#contracts/types/requirement-definition.type";
import type { SupportConversation } from "#contracts/types/support-conversation.type";
import { AttestationInvalidError } from "#core/errors/attestation-invalid.error";
import { RequirementBlockedError } from "#core/errors/requirement-blocked.error";
import { RequirementMoveRefusedError } from "#core/errors/requirement-move-refused.error";
import { blockedByOf } from "#core/functions/blocked-by-of.function";
import { checkAnswer } from "#core/functions/check-answer.function";
import { stuckReasonOf } from "#core/functions/stuck-reason-of.function";
import { REQUIREMENTS_CONSOLE_PATH } from "#node/constants/requirements-console-path.constant";
import { RequirementReminderDue } from "#node/events/requirement-reminder-due.event";
import { RequirementSupportRequested } from "#node/events/requirement-support-requested.event";
import type { RequirementState } from "#node/models/requirement-state.model";
import { RequirementsSettings } from "#node/requirements.settings";
import { RequirementChange } from "#node/schemas/requirement-change.schema";
import type { RequirementCaseService } from "#node/services/requirement-case.service";
import type { RequirementCatalogueService } from "#node/services/requirement-catalogue.service";
import type { RequirementCheckService } from "#node/services/requirement-check.service";
import type { RequirementStateService } from "#node/services/requirement-state.service";
import type { ChangeContext } from "#node/types/change-context.type";

/** A day in milliseconds. */
const DAY = 86_400_000;

/** Who calls, and when. */
type Call = { readonly actorId: string; readonly at: Date };

/** What every change works with: the requirement, the change context, the scope's statuses and the state row. */
type Work = {
  readonly definition: RequirementDefinition;
  readonly change: ChangeContext;
  readonly statuses: ReadonlyMap<string, RequirementStatus>;
  readonly state: RequirementState;
};

/**
 * The actions are thin: each calls one method here.
 *
 * @example
 * return this.center.start(input.requirementId, { actorId: ctx.actor.id, at: ctx.now() });
 */
export class RequirementCenterService extends Service {
  /** The resolved catalogue. */
  private readonly catalogue: RequirementCatalogueService;

  /** The scope's progress. */
  private readonly states: RequirementStateService;

  /** The automatic checks. */
  private readonly checks: RequirementCheckService;

  /** The staff queue. */
  private readonly cases: RequirementCaseService;

  /** The support desk. */
  private readonly desk: SupportDesk;

  /** The windows. */
  private readonly settings: SettingsReader;

  /**
   * @param catalogue - the resolved catalogue.
   * @param states - the scope's progress.
   * @param checks - the automatic checks.
   * @param cases - the staff queue.
   * @param desk - the bound support desk.
   * @param settings - the settings cascade.
   */
  constructor(
    catalogue: RequirementCatalogueService,
    states: RequirementStateService,
    checks: RequirementCheckService,
    cases: RequirementCaseService,
    desk: SupportDesk,
    settings: SettingsReader,
  ) {
    super();
    this.catalogue = catalogue;
    this.states = states;
    this.checks = checks;
    this.cases = cases;
    this.desk = desk;
    this.settings = settings;
  }

  /**
   * Starts a requirement (or resumes one waiting on the store); a started or done one is left as it is.
   *
   * @throws RequirementNotFoundError, RequirementBlockedError.
   */
  async start(requirementId: string, call: Call): Promise<RequirementChange> {
    const work = await this.prepare(requirementId, call);
    if (work.state.status === "not_started" || work.state.status === "waiting_on_store") {
      await this.states.transition(
        work.state,
        work.definition,
        "in_progress",
        "started",
        null,
        work.change,
        work.statuses,
      );
    }
    return this.finish(work);
  }

  /**
   * Records the member's answer to an attested requirement (starting it when not started); the status moves to done
   * only through `complete`, so an answer can be recorded while the member still waits on the store.
   *
   * @throws RequirementNotFoundError, RequirementBlockedError, RequirementMoveRefusedError (`not_attested`),
   *         AttestationInvalidError.
   */
  async attest(requirementId: string, answer: string, call: Call): Promise<RequirementChange> {
    const work = await this.prepare(requirementId, call);
    const check = work.definition.check;
    if (check.kind !== "attested") this.refuse(work.state, "done", "not_attested");
    const result = checkAnswer(check.kind === "attested" ? check.answerKind : "text", answer);
    if (!result.ok)
      throw AttestationInvalidError.create({ requirementId, answerCode: result.code });
    if (work.state.status === "not_started") {
      await this.states.transition(
        work.state,
        work.definition,
        "in_progress",
        "started",
        null,
        work.change,
        work.statuses,
      );
    }
    // A changed answer on a done requirement reopens it, and every done check that reads this answer (the seller check
    // reads the legal name), so the gate never trusts a result computed from an answer that is gone.
    if (work.state.status === "done" && work.state.answer !== result.answer) {
      await this.states.transition(
        work.state,
        work.definition,
        "in_progress",
        "reopened",
        "answer_changed",
        work.change,
        work.statuses,
      );
      await this.reopenReaders(requirementId, work.change, work.statuses);
    }
    this.states.attest(work.state, result.answer, work.change);
    return this.finish(work);
  }

  /**
   * Marks a requirement as waiting on the store, starting it first when not started; already waiting is left as it is.
   *
   * @throws RequirementNotFoundError, RequirementBlockedError, RequirementMoveRefusedError (from done).
   */
  async markWaiting(
    requirementId: string,
    note: string | null,
    call: Call,
  ): Promise<RequirementChange> {
    const work = await this.prepare(requirementId, call);
    if (work.state.status === "not_started") {
      await this.states.transition(
        work.state,
        work.definition,
        "in_progress",
        "started",
        null,
        work.change,
        work.statuses,
      );
    }
    if (work.state.status !== "waiting_on_store") {
      await this.states.transition(
        work.state,
        work.definition,
        "waiting_on_store",
        "waiting",
        note,
        work.change,
        work.statuses,
      );
    }
    return this.finish(work);
  }

  /**
   * Marks a requirement done; a done one is left as it is.
   *
   * @throws RequirementNotFoundError, RequirementBlockedError, RequirementMoveRefusedError (`answer_missing`,
   *         `check_not_passed`).
   */
  async complete(requirementId: string, call: Call): Promise<RequirementChange> {
    const work = await this.prepare(requirementId, call);
    if (work.state.status !== "done") {
      await this.states.transition(
        work.state,
        work.definition,
        "done",
        "completed",
        work.state.answer,
        work.change,
        work.statuses,
      );
    }
    return this.finish(work);
  }

  /**
   * Runs the automatic check and records it: a pass marks the requirement done, a failure reopens a done one (and
   * starts one not started).
   *
   * @throws RequirementNotFoundError, RequirementBlockedError, RequirementMoveRefusedError (`not_automatic`).
   */
  async runCheck(requirementId: string, call: Call): Promise<RequirementChange> {
    const work = await this.prepare(requirementId, call);
    if (work.definition.check.kind !== "automatic")
      this.refuse(work.state, "done", "not_automatic");
    const blockedBy = blockedByOf(work.definition, work.statuses);
    if (blockedBy.length > 0) throw RequirementBlockedError.create({ requirementId, blockedBy });
    const outcome = await this.checks.run(
      work.definition,
      work.state.tenantId,
      await this.states.answers(),
    );
    this.states.recordCheck(work.state, outcome, work.change);
    if (outcome.passed && work.state.status !== "done") {
      await this.states.transition(
        work.state,
        work.definition,
        "done",
        "completed",
        outcome.code,
        work.change,
        work.statuses,
      );
    } else if (!outcome.passed && work.state.status === "done") {
      await this.states.transition(
        work.state,
        work.definition,
        "in_progress",
        "reopened",
        outcome.code,
        work.change,
        work.statuses,
      );
    } else if (!outcome.passed && work.state.status === "not_started") {
      await this.states.transition(
        work.state,
        work.definition,
        "in_progress",
        "started",
        null,
        work.change,
        work.statuses,
      );
    }
    return this.finish(work);
  }

  /**
   * Opens (or continues) the support conversation about a requirement, links it to the state and records the
   * `requirement.support_requested` event for the desk and the staff inbox.
   *
   * @throws RequirementNotFoundError.
   */
  async contactSupport(
    requirementId: string,
    message: string,
    call: Call,
  ): Promise<SupportConversation> {
    const work = await this.prepare(requirementId, call);
    const conversation = await this.desk.open(
      {
        scopeId: work.state.tenantId,
        requirementId,
        title: work.definition.title["en"] ?? requirementId,
        status: work.state.status,
        message,
        requestedBy: call.actorId,
      },
      work.state.supportConversationId,
    );
    this.states.linkSupport(work.state, conversation.conversationId, work.change);
    work.state.record(
      RequirementSupportRequested.create({
        requirementId,
        conversationId: conversation.conversationId,
        message,
        requestedBy: call.actorId,
      }),
    );
    await this.finish(work);
    return conversation;
  }

  /**
   * The daily run in one scope: records a Notify reminder on each requirement the member has left in progress for
   * longer than the reminder window (at most once per window), and refreshes every state's staff-queue row.
   *
   * @returns the reminders recorded and the states queued.
   */
  async remind(limit: number, call: Call): Promise<{ reminded: number; queued: number }> {
    const catalogue = await this.catalogue.current();
    const { remindAfterDays, stuckAfterDays } = await this.settings.get(RequirementsSettings);
    const change: ChangeContext = { ...call, catalogueVersion: catalogue.version };
    const byId = new Map(catalogue.requirements.map((definition) => [definition.id, definition]));
    const window = remindAfterDays * DAY;
    let reminded = 0;
    let queued = 0;
    // The quietest first, so a scope with more rows than `limit` still reminds the ones waiting longest.
    const states = (await this.states.find({})).toSorted(
      (a, b) => a.activityAt.getTime() - b.activityAt.getTime(),
    );
    for (const state of states.slice(0, limit)) {
      const definition = byId.get(state.requirementId);
      const idle = call.at.getTime() - state.activityAt.getTime();
      const quietSinceReminder =
        state.remindedAt === null || call.at.getTime() - state.remindedAt.getTime() >= window;
      if (
        definition !== undefined &&
        state.status === "in_progress" &&
        idle >= window &&
        quietSinceReminder
      ) {
        state.record(
          RequirementReminderDue.create({
            requirementId: state.requirementId,
            titleEn: definition.title["en"] ?? state.requirementId,
            titleAr: definition.title["ar"] ?? definition.title["en"] ?? state.requirementId,
            idleDays: Math.floor(idle / DAY),
            link: `${REQUIREMENTS_CONSOLE_PATH}?item=${state.requirementId}`,
          }),
        );
        this.states.markReminded(state, change);
        reminded += 1;
      }
      const snapshot = this.states.snapshotOf(state);
      if (stuckReasonOf(snapshot, definition, call.at, { stuckAfterDays }) !== null) queued += 1;
      await this.cases.sync(state.tenantId, snapshot, definition, call.at, stuckAfterDays);
    }
    return { reminded, queued };
  }

  /** Reopens every done automatic requirement whose check reads `requirementId`'s answer. */
  private async reopenReaders(
    requirementId: string,
    change: ChangeContext,
    statuses: ReadonlyMap<string, RequirementStatus>,
  ): Promise<void> {
    const catalogue = await this.catalogue.current();
    for (const reader of catalogue.requirements) {
      if (reader.check.kind !== "automatic" || reader.check.legalNameFrom !== requirementId)
        continue;
      const state = await this.states.findOne({ requirementId: reader.id });
      if (state?.status !== "done") continue;
      await this.states.transition(
        state,
        reader,
        "in_progress",
        "reopened",
        `answer_changed:${requirementId}`,
        change,
        statuses,
      );
    }
  }

  /** Resolves the requirement, the change context, the scope's statuses and the state row. */
  private async prepare(requirementId: string, call: Call): Promise<Work> {
    const { definition, catalogue } = await this.catalogue.definition(requirementId);
    const change: ChangeContext = { ...call, catalogueVersion: catalogue.version };
    const statuses = await this.states.statuses();
    const state = await this.states.loadOrCreate(requirementId, change);
    return { definition, change, statuses, state };
  }

  /** Refreshes the staff-queue row and answers the row after the change. */
  private async finish(work: Work): Promise<RequirementChange> {
    const { stuckAfterDays } = await this.settings.get(RequirementsSettings);
    const { state, definition, change } = work;
    // The change itself is the latest activity: the row's own stamps are written only when the unit of work flushes.
    const snapshot = { ...this.states.snapshotOf(state), updatedAt: change.at };
    await this.cases.sync(state.tenantId, snapshot, definition, change.at, stuckAfterDays);
    return RequirementChange.create({
      requirementId: state.requirementId,
      status: state.status,
      answer: state.answer,
      lastCheckPassed: state.lastCheckPassed,
      lastCheckCode: state.lastCheckCode,
    });
  }

  /** Throws the move refusal for `reason`. */
  private refuse(state: RequirementState, to: string, reason: string): never {
    throw RequirementMoveRefusedError.create({
      requirementId: state.requirementId,
      from: state.status,
      to,
      reason,
    });
  }
}
