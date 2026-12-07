/**
 * Stackra file contract:
 * Purpose: integration tests of `PostgresSuppressionListDriver` on real Postgres: an added address is found under any
 *          case with its reason, adding again keeps one row with the newest reason, `remove` lifts it once, the stored
 *          row holds the hash and never the address, entries are kept per owner, and a platform entry is honoured by
 *          every tenant but never lifted by one; an entry added by its key (`addKey`) is the row the address finds.
 * Boundary: integration tier (`.int`): needs Docker for Testcontainers; the compiled 0001 migration creates the table.
 *           Each case runs in a transaction that sets `app.tenant_id`, as a scoped session would.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0239 (gap C); ADR 0134; STA-3543; STA-3554 (`addKey`).
 */
import { compileMigration } from "@stackra/database";
import { usePostgres } from "@stackra/database/testing";
import { describe, expect, it } from "@stackra/testing";

import { NotificationChannel } from "#contracts/enums/notification-channel.enum";
import { suppressionKey } from "#core/functions/suppression-key.function";
import { CreateSuppressionsMigration } from "#node/database/migrations/0001-create-suppressions.migration";
import { PostgresSuppressionListDriver } from "#node/drivers/postgres-suppression-list.driver";

const postgres = usePostgres({
  entities: [],
  migrations: [
    compileMigration(CreateSuppressionsMigration, { schema: "notifications", createsSchema: true }),
  ],
});

/** The raw-SQL surface of the entity manager. */
type Sql = { execute: (sql: string, params: readonly unknown[]) => Promise<unknown> };

/** Runs `work` with a list in a transaction whose `app.tenant_id` is `partition` (none when undefined). */
function inPartition<T>(
  partition: string | undefined,
  work: (list: PostgresSuppressionListDriver, sql: Sql) => Promise<T>,
): Promise<T> {
  const { database } = postgres;
  return database.transaction(async () => {
    const em = database.em() as unknown as Sql;
    if (partition !== undefined)
      await em.execute("select set_config('app.tenant_id', ?, true)", [partition]);
    return work(new PostgresSuppressionListDriver(database), em);
  });
}

describe(PostgresSuppressionListDriver, () => {
  it("adds, finds under any case, keeps one row, and lifts it once", async () => {
    await inPartition("ten_acme", async (list, sql) => {
      await expect(list.find(NotificationChannel.Mail, "ada@example.com")).resolves.toBeNull();
      await list.add(NotificationChannel.Mail, "Ada@Example.com", "bounced");
      await list.add(NotificationChannel.Mail, "ada@example.com", "complained");
      await expect(list.find(NotificationChannel.Mail, " ADA@example.com")).resolves.toMatchObject({
        channel: "mail",
        reason: "complained",
        platform: false,
      });
      const rows = (await sql.execute(
        "select * from notifications.suppressions where tenant_id = 'ten_acme'",
        [],
      )) as readonly Record<string, unknown>[];
      expect(rows).toHaveLength(1);
      expect(JSON.stringify(rows)).not.toContain("ada");
      await expect(list.remove(NotificationChannel.Mail, "ada@example.com")).resolves.toBe(true);
      await expect(list.remove(NotificationChannel.Mail, "ada@example.com")).resolves.toBe(false);
    });
  });

  it("keeps entries per tenant", async () => {
    await inPartition("ten_acme", (list) =>
      list.add(NotificationChannel.Mail, "ben@example.com", "manual"),
    );
    await expect(
      inPartition("ten_globex", (list) => list.find(NotificationChannel.Mail, "ben@example.com")),
    ).resolves.toBeNull();
    await expect(
      inPartition("ten_acme", (list) => list.find(NotificationChannel.Mail, "ben@example.com")),
    ).resolves.toMatchObject({ reason: "manual", platform: false });
  });

  it("honours a platform entry in every tenant, prefers the tenant's own, and never lets a tenant lift it", async () => {
    await inPartition(undefined, (list) =>
      list.add(NotificationChannel.Mail, "cy@example.com", "bounced"),
    );
    await expect(
      inPartition("ten_acme", (list) => list.find(NotificationChannel.Mail, "cy@example.com")),
    ).resolves.toMatchObject({ reason: "bounced", platform: true });
    await inPartition("ten_acme", (list) =>
      list.add(NotificationChannel.Mail, "cy@example.com", "manual"),
    );
    await expect(
      inPartition("ten_acme", (list) => list.find(NotificationChannel.Mail, "cy@example.com")),
    ).resolves.toMatchObject({ reason: "manual", platform: false });
    await inPartition("ten_acme", (list) =>
      list.remove(NotificationChannel.Mail, "cy@example.com"),
    );
    await expect(
      inPartition("ten_acme", (list) => list.remove(NotificationChannel.Mail, "cy@example.com")),
    ).resolves.toBe(false);
    await expect(
      inPartition("ten_globex", (list) => list.find(NotificationChannel.Mail, "cy@example.com")),
    ).resolves.toMatchObject({ platform: true });
  });

  it("adds by key the same row an address finds, and refuses a malformed key", async () => {
    const key = await suppressionKey(NotificationChannel.Mail, "dee@example.com");
    await inPartition("ten_acme", async (list, sql) => {
      await list.addKey(NotificationChannel.Mail, key, "complained");
      await list.add(NotificationChannel.Mail, "DEE@example.com", "bounced");
      await expect(list.find(NotificationChannel.Mail, "dee@example.com")).resolves.toMatchObject({
        reason: "bounced",
        platform: false,
      });
      const rows = (await sql.execute(
        "select address_hash from notifications.suppressions where tenant_id = 'ten_acme' and address_hash = ?",
        [key],
      )) as readonly Record<string, unknown>[];
      expect(rows).toHaveLength(1);
      await expect(
        list.addKey(NotificationChannel.Mail, "dee@example.com", "bounced"),
      ).rejects.toThrow(TypeError);
    });
  });
});
