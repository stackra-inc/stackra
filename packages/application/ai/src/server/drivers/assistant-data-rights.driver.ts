/**
 * Stackra file contract:
 * Purpose: `AssistantDataRights`, the assistant's `DataRightsHook`: `export` gives a person's threads with every turn
 *          (who spoke and the text, the page line taken off); `erase` drops each thread's envelope log, then erases
 *          the person's conversations with their messages (`ConversationStore.forget`, which removes those
 *          conversations' runs first) and the runs that acted for them elsewhere (`RunStore.forget`). Both are
 *          audited as ids and counts when an `AuditSink` is bound.
 * Boundary: a driver over the existing stores; it adds no table. A legal hold keeps what it covers (the stores' rule),
 *           so a held conversation and its log stay. Idempotent: a second erase removes nothing more.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28); ADR 0189 (decisions 1 and 2: the export, and erasure reaching every
 *                     copy); ADR 0100 (decision 9).
 */
import { Driver } from "@stackra/container";
import type { Clock } from "@stackra/contracts";

import type { AuditSink } from "#contracts/ports/audit-sink.port";
import type { ConversationStore } from "#contracts/ports/conversation-store.port";
import { DataRightsHook } from "#contracts/ports/data-rights-hook.port";
import type { RunStore } from "#contracts/ports/run-store.port";
import type { ThreadStore } from "#contracts/ports/thread-store.port";
import type { AssistantAuditEvent } from "#contracts/types/assistant-audit-event.type";
import type { AssistantErasure } from "#contracts/types/assistant-erasure.type";
import type { AssistantSubjectExport } from "#contracts/types/assistant-subject-export.type";
import { historyOf } from "#server/functions/history-of.function";
import { withoutPageContext } from "#server/functions/without-page-context.function";

/**
 * The assistant's data rights.
 *
 * @example
 * const rights = new AssistantDataRights(conversations, runs, threads, clock, audit);
 * await rights.erase("usr_1"); // from the host's erasure saga
 */
export class AssistantDataRights extends Driver(DataRightsHook) {
  private readonly conversations: ConversationStore;

  private readonly runs: RunStore;

  private readonly threads: ThreadStore;

  private readonly clock: Clock;

  private readonly audit: AuditSink | undefined;

  /**
   * @param conversations - where the threads and their text live.
   * @param runs - where the runs live.
   * @param threads - each thread's envelope log.
   * @param clock - the current time, for the audit entries.
   * @param audit - where export and erase are audited; none when absent.
   */
  constructor(
    conversations: ConversationStore,
    runs: RunStore,
    threads: ThreadStore,
    clock: Clock,
    audit?: AuditSink,
  ) {
    super();
    this.conversations = conversations;
    this.runs = runs;
    this.threads = threads;
    this.clock = clock;
    this.audit = audit;
  }

  /** Implements `DataRightsHook.export`, documented there. */
  async export(principalId: string): Promise<AssistantSubjectExport> {
    const owned = await this.conversations.ofPrincipal(principalId);
    const threads = await Promise.all(
      owned.map(async (conversation) => ({
        threadId: conversation.id,
        createdAt: conversation.createdAt.toISOString(),
        turns: historyOf(
          await this.conversations.messages(conversation.id),
          Number.POSITIVE_INFINITY,
          withoutPageContext,
          Number.POSITIVE_INFINITY,
        ),
      })),
    );
    await this.record({
      kind: "export",
      principalId,
      counts: {
        threads: threads.length,
        turns: threads.reduce((sum, thread) => sum + thread.turns.length, 0),
      },
    });
    return { principalId, threads };
  }

  /** Implements `DataRightsHook.erase`, documented there. */
  async erase(principalId: string): Promise<AssistantErasure> {
    const owned = await this.conversations.ofPrincipal(principalId);
    const removed = await this.conversations.forget(principalId);
    // A held conversation stays, and so does its log; every other log goes with its conversation.
    const kept = new Set(
      (await this.conversations.ofPrincipal(principalId)).map((each) => each.id),
    );
    for (const conversation of owned)
      if (!kept.has(conversation.id)) await this.threads.forget(conversation.id);
    const runs = await this.runs.forget(principalId);
    await this.record({ kind: "erase", principalId, counts: { threads: removed, runs } });
    return { threads: removed, runs };
  }

  /** Writes one audit entry; a failed write never fails the request. */
  private async record(
    event: Pick<AssistantAuditEvent, "kind" | "principalId" | "counts">,
  ): Promise<void> {
    await this.audit
      ?.record({ ...event, at: this.clock.now(), outcome: "ok" })
      .catch(() => undefined);
  }
}
