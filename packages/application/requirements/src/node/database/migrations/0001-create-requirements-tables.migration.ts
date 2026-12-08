/**
 * Stackra file contract:
 * Purpose: the Requirements Center's tables: `requirements.requirement_states` (a scope's progress per requirement),
 *          `requirements.requirement_audit_entries` (the audit trail) and `requirements.requirement_cases` (the staff
 *          queue, platform rows).
 * Boundary: a frozen snapshot of `requirements.requirement_state`, `requirements.requirement_audit_entry` and
 *           `requirements.requirement_case`, never edited once on main: it imports only @stackra/database and every
 *           name is a literal. Every column states its nullability and a comment equal to the model field's docblock.
 *           Partner macros write the conventions: `hasPublicId`, `timestamps`, `versioned`, and `belongsToTenant`
 *           (@stackra/tenancy: the scope column, its index and the forced equality policy; `{ nullable: true }` for the
 *           queue, whose NULL rows only a platform call sees). Indexes on tables created here build inside the
 *           transaction. No `down()`: gen derives the dev inverse; production is forward only.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 13 and 20); ADR 0159 (as amended: snapshots, partner macros, comments and
 *                     nullability); ADR 0239; ADR 0231 (index and key names); STA-3735.
 */
import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";

/** Three tables; the unique indexes keep one state and one queue row per scope and requirement. */
export class CreateRequirementsTablesMigration extends Migration {
  /** Creates the states, the audit entries and the staff queue. */
  up(schema: SchemaBuilder): void {
    schema.create("requirement_states", (t: Blueprint) => {
      t.hasPublicId("rqs");
      t.belongsToTenant();
      t.timestamps();
      t.versioned();
      t.string("requirement_id", 64).notNull().comment("The catalogue id of the requirement.");
      t.enum("status", ["not_started", "in_progress", "waiting_on_store", "done"])
        .notNull()
        .default("not_started")
        .comment("Where the scope stands on it.");
      t.timestamp("status_since").notNull().comment("When the status last changed.");
      t.timestamp("activity_at")
        .notNull()
        .comment("When the member (or a check) last did something on it; reminders do not count.");
      t.string("answer", 500)
        .nullable()
        .comment("The attested answer as recorded; null until attested.");
      t.boolean("last_check_passed")
        .nullable()
        .comment("Whether the last automatic check passed; null before the first check.");
      t.string("last_check_code", 64)
        .nullable()
        .comment("The last automatic check's reason code; null before the first check.");
      t.timestamp("last_check_at")
        .nullable()
        .comment("When the last automatic check ran; null before the first check.");
      t.string("support_conversation_id", 120)
        .nullable()
        .comment("The support conversation opened about it; null when none.");
      t.timestamp("reminded_at")
        .nullable()
        .comment("When the last Notify reminder went out; null when none.");
      t.string("catalogue_version", 120)
        .notNull()
        .comment("The catalogue version the last change was made under.");
      t.unique(["tenant_id", "requirement_id"]);
      t.index(["tenant_id", "status"]);
      t.index(["status", "updated_at"]);
    });
    schema.create("requirement_audit_entries", (t: Blueprint) => {
      t.hasPublicId("rqa");
      t.belongsToTenant();
      t.string("requirement_id", 64).notNull().comment("The catalogue id of the requirement.");
      t.enum("kind", [
        "started",
        "attested",
        "waiting",
        "completed",
        "check_passed",
        "check_failed",
        "support_requested",
        "reminded",
        "reopened",
      ])
        .notNull()
        .comment("What the entry records.");
      t.enum("from_status", ["not_started", "in_progress", "waiting_on_store", "done"])
        .nullable()
        .comment("The status before the change; null when the status did not change.");
      t.enum("to_status", ["not_started", "in_progress", "waiting_on_store", "done"])
        .nullable()
        .comment("The status after the change; null when the status did not change.");
      t.string("detail", 1000)
        .nullable()
        .comment(
          "The answer, check code, conversation id or note the change carried; null when none.",
        );
      t.string("actor_id", 64)
        .notNull()
        .comment("The public id of the person, agent or job that made the change; pseudonymous.");
      t.timestamp("at").notNull().comment("When the change happened.");
      t.string("catalogue_version", 120)
        .notNull()
        .comment("The catalogue version the change was made under.");
      t.index(["tenant_id", "requirement_id", "at"]);
    });
    schema.create("requirement_cases", (t: Blueprint) => {
      t.hasPublicId("rqc");
      t.belongsToTenant({ nullable: true });
      t.timestamps();
      t.string("scope_id", 64).notNull().comment("The member's scope (its public id).");
      t.string("requirement_id", 64).notNull().comment("The catalogue id of the requirement.");
      t.enum("status", ["not_started", "in_progress", "waiting_on_store", "done"])
        .notNull()
        .comment("Where the member stands on it.");
      t.enum("reason", ["waiting_on_member", "waiting_on_store", "support_requested"])
        .notNull()
        .comment("Why it is in the queue.");
      t.timestamp("since")
        .notNull()
        .comment(
          "Since when it has been stuck: the last activity, or when it began waiting on the store.",
        );
      t.string("support_conversation_id", 120)
        .nullable()
        .comment("The open support conversation; null when none.");
      t.unique(["scope_id", "requirement_id"]);
      t.index(["reason", "since"]);
    });
  }
}
