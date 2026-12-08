/**
 * Stackra file contract:
 * Purpose: `checklistOf(catalogue, snapshots, store)`, one store's checklist: every catalogue requirement for that
 *          store joined with the scope's progress, what blocks it, its next step, and whether publishing may go ahead.
 * Boundary: pure. A requirement with no snapshot is `not_started`. The next step is the first guided step for a
 *           requirement not started, the step after the first for one in progress (the member already began), and the
 *           "wait" note (the last step) while waiting on the store; null when done.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("listing, per member and per store, every requirement with its status and the next
 *                     step").
 */
import type { RequirementStatus } from "#contracts/enums/requirement-status.enum";
import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import type { LocalizedText } from "@stackra/contracts";
import type { RequirementCatalogue } from "#contracts/types/requirement-catalogue.type";
import type { RequirementDefinition } from "#contracts/types/requirement-definition.type";
import { blockedByOf } from "#core/functions/blocked-by-of.function";
import type { ProgressSnapshot } from "#core/types/progress-snapshot.type";
import type { RequirementItem } from "#core/types/requirement-item.type";
import type { StoreChecklist } from "#core/types/store-checklist.type";

/** The step text the member should act on next. */
function nextStepOf(
  definition: RequirementDefinition,
  status: RequirementStatus,
): LocalizedText | null {
  const steps = definition.steps;
  if (status === "done" || steps.length === 0) return null;
  if (status === "not_started") return steps[0]?.title ?? null;
  if (status === "waiting_on_store") return steps.at(-1)?.title ?? null;
  return (steps[1] ?? steps[0])?.title ?? null;
}

/**
 * The checklist the Requirements Center shows for `store`.
 *
 * @example
 * const appStore = checklistOf(catalogue, snapshots, "app_store");
 * appStore.ready; // false while a required item is open
 */
export function checklistOf(
  catalogue: RequirementCatalogue,
  snapshots: readonly ProgressSnapshot[],
  store: RequirementStore,
): StoreChecklist {
  const byId = new Map(snapshots.map((snapshot) => [snapshot.requirementId, snapshot]));
  const statuses = new Map(snapshots.map((snapshot) => [snapshot.requirementId, snapshot.status]));
  const items: RequirementItem[] = catalogue.requirements
    .filter((definition) => definition.stores.includes(store))
    .map((definition) => {
      const snapshot = byId.get(definition.id);
      const status = snapshot?.status ?? "not_started";
      const last = snapshot?.lastCheck ?? null;
      const check = definition.check;
      return {
        id: definition.id,
        stores: definition.stores,
        title: definition.title,
        description: definition.description,
        status,
        required: definition.required,
        checkKind: check.kind,
        attestation:
          check.kind === "attested"
            ? { question: check.question, answerKind: check.answerKind }
            : null,
        answer: snapshot?.answer ?? null,
        steps: definition.steps,
        documents: definition.documents,
        typicalWait: definition.typicalWait,
        dependsOn: definition.dependsOn,
        blockedBy: blockedByOf(definition, statuses),
        nextStep: nextStepOf(definition, status),
        lastCheck:
          last === null
            ? null
            : {
                passed: last.passed,
                code: last.code,
                message: last.message,
                at: last.at.toISOString(),
              },
        supportConversationId: snapshot?.supportConversationId ?? null,
        updatedAt: snapshot?.updatedAt.toISOString() ?? null,
      };
    });
  const missing = items
    .filter((item) => item.required && item.status !== "done")
    .map((item) => item.id);
  return { store, ready: missing.length === 0, missing, items };
}
