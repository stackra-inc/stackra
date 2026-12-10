/**
 * Stackra file contract:
 * Purpose: unit tests of `ChainKeyIdMigration` (STA-3977 F1): it adds a nullable `key_id` column of 32 characters, with
 *          the model field's comment, to both chained tables, and nothing else.
 * Boundary: test only; pure compilation through @stackra/database, no database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0159 (as amended); STA-3977.
 */
import { compileMigration } from "@stackra/database";
import { describe, expect, it } from "@stackra/testing";

import { ChainKeyIdMigration } from "#node/database/migrations/0005-chain-key-id.migration";

describe("ChainKeyIdMigration", () => {
  const { steps } = compileMigration(ChainKeyIdMigration, { schema: "access_log" });
  const sql = steps.flatMap((step) => step.sql).join("\n");

  it("adds a nullable key id to both chained tables", () => {
    for (const table of ["access_log_entries", "audit_log_entries"]) {
      expect(sql).toContain(
        `alter table "access_log"."${table}" add column "key_id" varchar(32) null`,
      );
      expect(sql).toContain(`comment on column "access_log"."${table}"."key_id"`);
    }
  });

  it("sets no default, so no row is rewritten", () => {
    expect(sql).not.toMatch(/default/i);
  });
});
