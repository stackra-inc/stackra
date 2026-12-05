/**
 * Stackra file contract:
 * Purpose: unit tests of migration 0007: the four nullable binding columns on `ai.run_approvals`, and their inverse.
 * Boundary: test only; compiles the migration to SQL, no database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 24).
 */
import { compileMigration } from "@stackra/database";
import { describe, expect, it } from "@stackra/testing";

import { AddDecisionBindingsMigration } from "#node/database/migrations/0007-add-decision-bindings.migration";

describe("AddDecisionBindingsMigration", () => {
  const { steps } = compileMigration(AddDecisionBindingsMigration, { schema: "ai" });
  const sql = steps.flatMap((step) => step.sql).join("\n");
  const inverse = steps.flatMap((step) => (step.inverse === false ? [] : step.inverse)).join("\n");

  it("adds the binding columns to the approvals, all nullable", () => {
    expect(sql).toContain('"ai"."run_approvals"');
    expect(sql).toMatch(/"binding" jsonb null/);
    expect(sql).toMatch(/"thread_id" varchar\(64\) null/);
    expect(sql).toMatch(/"expires_at" timestamptz null/);
    expect(sql).toMatch(/"claimed_at" timestamptz null/);
    expect(inverse).toContain('"binding"');
  });
});
