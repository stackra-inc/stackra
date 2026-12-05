/**
 * Stackra file contract:
 * Purpose: migration 0007 of the ai tables: the assistant's decision binding beside its approval, so every server
 *          instance finds it and a token is used once across all of them: `binding` (the decision request without its
 *          preview text, the tool call, the hash, the asker and the approvers), `thread_id`, `expires_at` and
 *          `claimed_at`, which a single conditional `update … where claimed_at is null` sets.
 * Boundary: four nullable columns on `ai.run_approvals`, which stays updatable (its status changes); no new table, and
 *           no text: ids, a hash and times (ADR 0100 decision 9). No index: a
 *           thread's open bindings are few, and an index on this existing table would need `concurrently` (ADR 0159).
 * Runtime: node
 * Governing contract: ADR 0538 (decision 24, amendment of 2026-12-05); ADR 0100 (decision 9); ADR 0399.
 */
import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";

/** Adds the decision binding columns to the approvals. */
export class AddDecisionBindingsMigration extends Migration {
  /** Four nullable columns. */
  up(schema: SchemaBuilder): void {
    schema.table("run_approvals", (t: Blueprint) => {
      t.jsonb("binding")
        .nullable()
        .comment(
          "The assistant decision bound to this approval: ids, the hash, the asker; null when none.",
        );
      t.string("thread_id", 64)
        .nullable()
        .comment("The assistant thread (conversation) of the binding; null when none.");
      t.timestamp("expires_at")
        .nullable()
        .comment("When the bound decision expires; null when none.");
      t.timestamp("claimed_at")
        .nullable()
        .comment("When a press used the bound decision; set once, by a conditional update.");
    });
  }
}
