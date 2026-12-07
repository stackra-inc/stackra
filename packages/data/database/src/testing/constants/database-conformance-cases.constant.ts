/**
 * Stackra file contract:
 * Purpose: `DATABASE_CONFORMANCE_CASES`, the cases of the shared `Database` suite, in the order they run:
 *          `database.commit`, `database.savepoint`, `database.scope-fail-closed`, `database.scope-apart`,
 *          `database.settings-no-leak` and `database.timeouts` (each documented on `runDatabaseConformance`).
 * Boundary: data and the case bodies only, free of any test framework: each case answers its mismatches in words. A
 *           case writes only rows whose id starts with its run's tag, so runs never see each other's rows, and reads
 *           and writes the suite's table (`databaseConformanceSql`) as the context's role, inside a transaction the
 *           driver opens (`set local role` lasts only as long as that transaction). Expected refusals are recognised
 *           by the error being thrown at all, never by its message, so any driver's error wording passes.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan);
 *                     `.agents/rules/tenancy.md` (two layers, fail closed).
 */
import { Duration } from "@stackra/contracts";
import type { PublicId, ScopeRef } from "@stackra/contracts";

import { sqlStateOf } from "#core/functions/sql-state-of.function";
import { DATABASE_CONFORMANCE_TABLE } from "#testing/constants/database-conformance-table.constant";
import type { DatabaseConformanceCase } from "#testing/types/database-conformance-case.type";
import type { DatabaseConformanceContext } from "#testing/types/database-conformance-context.type";

const { table: TABLE } = DATABASE_CONFORMANCE_TABLE;

/** The two scopes every case keeps apart. */
const SCOPE_A: ScopeRef = { id: "scp_conformance_a" as PublicId<"scp">, path: "conformance.a" };
const SCOPE_B: ScopeRef = { id: "scp_conformance_b" as PublicId<"scp">, path: "conformance.b" };

/** Postgres's `query_canceled`: what a statement over its `statement_timeout` fails with. */
const QUERY_CANCELED = "57014";

/** The marker a case throws to roll its own work back. */
class Rollback extends Error {}

/** The mismatch of `got` against `want`; empty when equal. */
function same(label: string, got: unknown, want: unknown): string[] {
  return JSON.stringify(got) === JSON.stringify(want)
    ? []
    : [`${label}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`];
}

/** Takes the context's role for the rest of the running transaction. */
async function actAs(context: DatabaseConformanceContext): Promise<void> {
  if (context.role === undefined) return;
  // the same plain identifier rule databaseConformanceSql applies, checked again here before the text is built
  if (!/^[a-z_][a-z0-9_]{0,62}$/.test(context.role))
    throw new TypeError(`"${context.role}" is not a plain lower-case role name`);
  // raw-sql: the role is checked as a plain identifier just above; set local ends with the transaction
  // nosemgrep: stackra.sql-interpolated-string -- a role name cannot be a bind parameter; it was checked as a plain identifier just above
  await context.database.em().execute(`set local role ${context.role}`);
}

/** Inserts the row `name` of this run in `scope` (its scope id is the policy's subject). */
async function insert(
  context: DatabaseConformanceContext,
  name: string,
  scope: ScopeRef,
): Promise<void> {
  // raw-sql: the conformance table is the suite's own fixture (no entity maps it); values are bind parameters
  await context.database
    .em()
    .execute(`insert into ${TABLE} (id, scope_id, label) values (?, ?, ?)`, [
      `${context.tag}${name}`,
      scope.id,
      name,
    ]);
}

/** The names of this run's rows the running transaction sees, sorted. */
async function names(context: DatabaseConformanceContext): Promise<string[]> {
  // raw-sql: the conformance table is the suite's own fixture (no entity maps it); values are bind parameters
  const rows: readonly { label: string }[] = await context.database
    .em()
    .execute(`select label from ${TABLE} where id like ? order by label`, [`${context.tag}%`]);
  return rows.map((row) => row.label);
}

/** What `scope` sees of this run's rows, as the context's role. */
function seenBy(
  context: DatabaseConformanceContext,
  scope: ScopeRef | readonly ScopeRef[],
): Promise<string[]> {
  return context.database.withScope(scope, async () => {
    await actAs(context);
    return names(context);
  });
}

/** Whether `work` was refused (threw anything). */
async function refused(work: () => Promise<unknown>): Promise<boolean> {
  try {
    await work();
    return false;
  } catch {
    return true;
  }
}

/** Runs `work` and swallows only the case's own `Rollback` marker. */
async function rollingBack(work: () => Promise<unknown>): Promise<void> {
  try {
    await work();
  } catch (error) {
    if (!(error instanceof Rollback)) throw error;
  }
}

/** What `SETTINGS_SQL` answers: the scope setting, the statement timeout and the acting role. */
interface SettingsRow {
  readonly scope?: string;
  readonly timeout?: string;
  readonly who?: string;
}

/** The settings a fresh transaction (and an autocommit read) sees on whatever connection it gets. */
const SETTINGS_SQL =
  "select coalesce(current_setting('app.scope_id', true), '') as scope, current_setting('statement_timeout') as timeout, current_user as who";

/** Every case, in run order. */
export const DATABASE_CONFORMANCE_CASES: readonly DatabaseConformanceCase[] = [
  {
    id: "database.commit",
    run: async (context) => {
      const { database } = context;
      await database.transaction(() =>
        database.withScope(SCOPE_A, async () => {
          await actAs(context);
          await insert(context, "kept", SCOPE_A);
        }),
      );
      await rollingBack(() =>
        database.transaction(() =>
          database.withScope(SCOPE_A, async () => {
            await actAs(context);
            await insert(context, "dropped", SCOPE_A);
            throw new Rollback();
          }),
        ),
      );
      return same("rows after a commit and a rollback", await seenBy(context, SCOPE_A), ["kept"]);
    },
  },
  {
    id: "database.savepoint",
    run: async (context) => {
      const { database } = context;
      await database.withScope(SCOPE_A, async () => {
        await actAs(context);
        await insert(context, "outer", SCOPE_A);
        await rollingBack(() =>
          database.transaction(async () => {
            await insert(context, "inner", SCOPE_A);
            throw new Rollback();
          }),
        );
      });
      return same("rows after a failed nested transaction", await seenBy(context, SCOPE_A), [
        "outer",
      ]);
    },
  },
  {
    id: "database.scope-fail-closed",
    run: async (context) => {
      const { database } = context;
      await database.withScope(SCOPE_A, async () => {
        await actAs(context);
        await insert(context, "owned", SCOPE_A);
      });
      const unscoped = await database.transaction(async () => {
        await actAs(context);
        return names(context);
      });
      const writeRefused = await refused(() =>
        database.transaction(async () => {
          await actAs(context);
          await insert(context, "orphan", SCOPE_A);
        }),
      );
      return [
        ...same("rows read outside a scope", unscoped, []),
        ...same("rows read with no granted scope", await seenBy(context, []), []),
        ...(writeRefused ? [] : ["a write outside a scope was accepted"]),
        ...same("rows the owning scope sees", await seenBy(context, SCOPE_A), ["owned"]),
      ];
    },
  },
  {
    id: "database.scope-apart",
    run: async (context) => {
      const { database } = context;
      await database.withScope(SCOPE_A, async () => {
        await actAs(context);
        await insert(context, "a", SCOPE_A);
      });
      await database.withScope(SCOPE_B, async () => {
        await actAs(context);
        await insert(context, "b", SCOPE_B);
      });
      const touched = await database.withScope(SCOPE_A, async () => {
        await actAs(context);
        // raw-sql: an update that must return the rows row-level security let it touch, on the suite's fixture table
        const rows: readonly { id: string }[] = await database
          .em()
          .execute(`update ${TABLE} set label = 'taken' where id = ? returning id`, [
            `${context.tag}b`,
          ]);
        return rows.length;
      });
      const crossWriteRefused = await refused(() =>
        database.withScope(SCOPE_A, async () => {
          await actAs(context);
          await insert(context, "smuggled", SCOPE_B);
        }),
      );
      return [
        ...same("rows scope A sees", await seenBy(context, SCOPE_A), ["a"]),
        ...same("rows scope B sees", await seenBy(context, SCOPE_B), ["b"]),
        ...same("rows of scope B that scope A updated", touched, 0),
        ...(crossWriteRefused ? [] : ["scope A wrote a row of scope B"]),
      ];
    },
  },
  {
    id: "database.settings-no-leak",
    run: async (context) => {
      const { database } = context;
      const mismatches: string[] = [];
      const check = (where: string, row: SettingsRow | undefined): void => {
        if (row === undefined) {
          mismatches.push(`${where}: no settings row`);
          return;
        }
        if (row.scope !== "")
          mismatches.push(`${where}: app.scope_id leaked as ${JSON.stringify(row.scope)}`);
        if (row.timeout === "1234ms")
          mismatches.push(`${where}: a transaction's statement_timeout leaked`);
        if (context.role !== undefined && row.who === context.role)
          mismatches.push(`${where}: a transaction's role leaked`);
      };
      // several rounds, so a transaction pool hands a later transaction the connection an earlier one used
      for (let round = 1; round <= 5; round += 1) {
        await database.withScope(SCOPE_A, async () => {
          await actAs(context);
          // raw-sql: a caller's own transaction-local timeout, the setting the case proves never reaches the next transaction
          await database.em().execute("set local statement_timeout = 1234");
          await names(context);
        });
        const [next]: readonly SettingsRow[] = await database.transaction(() =>
          database.em().execute(SETTINGS_SQL),
        );
        check(`transaction after round ${round}`, next);
      }
      const [plain]: readonly SettingsRow[] = await database.em().execute(SETTINGS_SQL);
      check("statement outside a transaction", plain);
      return mismatches;
    },
  },
  {
    id: "database.timeouts",
    run: async (context) => {
      const { database } = context;
      let state: string | undefined;
      let finished = false;
      try {
        await database.transaction(
          async () => {
            // raw-sql: pg_sleep outlasts the configured statement timeout, which is what the case proves cancels it
            await database.em().execute("select pg_sleep(2)");
            finished = true;
          },
          { timeout: Duration.parse("200ms") },
        );
      } catch (error) {
        state = sqlStateOf(error);
      }
      // raw-sql: current_setting reads the timeout the next transaction starts with; no ORM call reads a setting
      const [after]: readonly { timeout?: string }[] = await database.transaction(() =>
        database.em().execute("select current_setting('statement_timeout') as timeout"),
      );
      return [
        ...(finished ? ["a statement over the transaction's timeout ran to the end"] : []),
        ...(finished || state === QUERY_CANCELED
          ? []
          : [
              `the timed-out statement failed with ${state ?? "no SQL state"}, not ${QUERY_CANCELED}`,
            ]),
        ...(after?.timeout === "200ms"
          ? ["the transaction's timeout outlived it (set per session)"]
          : []),
      ];
    },
  },
];
