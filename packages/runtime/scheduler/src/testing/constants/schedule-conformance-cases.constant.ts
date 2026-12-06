/**
 * Stackra file contract:
 * Purpose: `SCHEDULE_CONFORMANCE_CASES`, the rules of the `ScheduleDriver` port as runnable cases, in run order:
 *          - `schedule.add-list`: an added schedule is listed in its scope and loads by id, every field kept.
 *          - `schedule.scope-apart`: a scope never lists or removes another scope's schedule.
 *          - `schedule.fire-once`: `recordFire` answers true once per key and slot, false on every repeat, also from
 *            two callers at once; another key or slot is its own.
 *          - `schedule.forget-fires`: `forgetFires` lets a key fire again only for the slots it forgot (at or before
 *            `through`); a later slot, and another key, stay recorded.
 *          - `schedule.watermarks`: `advance` moves a key's watermark forward only, and `watermarks` reads it back.
 *          - `schedule.claim`: `claim` answers every stored schedule with what decides its runs and an owner id that is
 *            a string when present, for the minute tick.
 *          - `schedule.transaction`: work in `transaction` that throws leaves no fire and no watermark behind.
 * Boundary: test code only, in the `./testing` entry, vendor-neutral and free of any test framework. Every case mints
 *           its own schedule ids, scopes and keys, so the cases share one store (a Postgres database for the file)
 *           without reading each other's rows, and a case checks only the rows it wrote. Fixed instants, so no clock
 *           runs. The schedules a case writes are platform rows in whatever isolation the caller runs the suite in;
 *           tenant isolation is each driver's own test (the Postgres isolation test), not a store rule here.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0148 (decisions 4 and 5); ADR 0239
 *                     (2026-11-07 amendment, gaps A and C); ADR 0542 (conformance plan).
 */
import type { PublicId, ScopeRef } from "@stackra/contracts";

import { Misfire } from "#contracts/index";
import type { Schedule, ScheduleDriver } from "#contracts/index";
import { mintScheduleId } from "#core/functions/mint-schedule-id.function";
import type { ScheduleConformanceCase } from "#testing/types/schedule-conformance-case.type";

/** 12:`minute` UTC on 2026-12-06: the slots the cases record and the instants watermarks move to. */
const at = (minute: number): Date => new Date(Date.UTC(2026, 11, 6, 12, minute, 0));

/** A fresh scope node, a direct child of the platform, with a valid public id. */
function scopeOf(): ScopeRef {
  const id = `scp_${mintScheduleId().slice(4)}` as PublicId<"scp">;
  return { id, path: `platform.${id}` };
}

/** A fire or watermark key no other case or run uses. */
const keyOf = (rule: string): string => `conformance.${rule}.${mintScheduleId().slice(4)}@1`;

/** A schedule of `scope`, made at 11:00 UTC, with `fields` over it. */
function scheduleOf(scope: ScopeRef, fields: Partial<Schedule> = {}): Schedule {
  return {
    id: mintScheduleId(),
    scope,
    key: "conformance.digest.send@1",
    cron: "0 8 * * 1",
    timeZone: "Asia/Dubai",
    input: { audience: "owners", limit: 5, nested: { on: true } },
    misfire: Misfire.Once,
    createdAt: new Date(Date.UTC(2026, 11, 6, 11, 0, 0)),
    ...fields,
  };
}

/**
 * `schedules` in id order. A store lists oldest first: memory by insertion, Postgres by the UUIDv7 id, and two ids
 * minted in one millisecond are in random order, so a case adds its schedules in id order and both readings agree.
 */
function byId(...schedules: readonly Schedule[]): Schedule[] {
  const ordered = [...schedules];
  ordered.sort((left, right) => (left.id < right.id ? -1 : 1));
  return ordered;
}

/** `value` as JSON with every object's keys sorted, so a store that reorders keys (jsonb) still compares equal. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (value !== null && typeof value === "object") {
    const record = value as Readonly<Record<string, unknown>>;
    const keys = Object.keys(record);
    keys.sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/** The mismatch of `got` against `want`, compared canonically; empty when equal. */
function same(label: string, got: unknown, want: unknown): string[] {
  return canonical(got) === canonical(want)
    ? []
    : [`${label}: expected ${canonical(want)}, got ${canonical(got)}`];
}

/** The fields of a schedule a store must keep, as plain data. */
const kept = (schedule: Schedule | undefined) =>
  schedule === undefined
    ? undefined
    : {
        id: schedule.id,
        scope: { id: schedule.scope.id, path: schedule.scope.path },
        key: schedule.key,
        cron: schedule.cron,
        timeZone: schedule.timeZone,
        input: schedule.input,
        misfire: schedule.misfire,
        createdAt: schedule.createdAt.getTime(),
      };

/** Every case, in run order. */
export const SCHEDULE_CONFORMANCE_CASES: readonly ScheduleConformanceCase[] = [
  {
    id: "schedule.add-list",
    run: async (driver: ScheduleDriver) => {
      const scope = scopeOf();
      const [first, second] = byId(
        scheduleOf(scope),
        scheduleOf(scope, { cron: "*/15 * * * *", timeZone: "UTC", input: {} }),
      ) as [Schedule, Schedule];
      await driver.add(first);
      await driver.add(second);
      const listed = await driver.schedules(scope);
      return [
        ...same("schedules(scope) lists both, oldest first, every field kept", listed.map(kept), [
          kept(first),
          kept(second),
        ]),
        ...same("load(id) answers the schedule", kept(await driver.load(first.id)), kept(first)),
        ...same(
          "load(unknown id) answers undefined",
          await driver.load(mintScheduleId()),
          undefined,
        ),
      ];
    },
  },
  {
    id: "schedule.scope-apart",
    run: async (driver: ScheduleDriver) => {
      const [left, right] = [scopeOf(), scopeOf()];
      const mine = scheduleOf(left);
      const theirs = scheduleOf(right);
      await driver.add(mine);
      await driver.add(theirs);
      const misses = [
        ...same(
          "schedules(left) lists only left's",
          (await driver.schedules(left)).map((one) => one.id),
          [mine.id],
        ),
        ...same("remove(theirs, left) answers false", await driver.remove(theirs.id, left), false),
        ...same(
          "a refused remove keeps the schedule",
          (await driver.load(theirs.id))?.id,
          theirs.id,
        ),
        ...same("remove(theirs, right) answers true", await driver.remove(theirs.id, right), true),
      ];
      return [
        ...misses,
        ...same("a removed schedule no longer loads", await driver.load(theirs.id), undefined),
        ...same("a second remove answers false", await driver.remove(theirs.id, right), false),
        ...same(
          "removing right's schedule leaves left's",
          (await driver.schedules(left)).map((one) => one.id),
          [mine.id],
        ),
      ];
    },
  },
  {
    id: "schedule.fire-once",
    run: async (driver: ScheduleDriver) => {
      const key = keyOf("fire_once");
      const other = keyOf("fire_once");
      const misses = [
        ...same(
          "the first record of a slot answers true",
          await driver.recordFire(key, at(0)),
          true,
        ),
        ...same("a repeat answers false", await driver.recordFire(key, at(0)), false),
        ...same("another slot of the key is its own", await driver.recordFire(key, at(1)), true),
        ...same(
          "the same slot of another key is its own",
          await driver.recordFire(other, at(0)),
          true,
        ),
      ];
      // Two callers at once, as two overlapping firings or two instances' ticks: exactly one wins.
      const raced = await Promise.all([
        driver.recordFire(key, at(2)),
        driver.recordFire(key, at(2)),
      ]);
      return [
        ...misses,
        ...same(
          "two callers recording one slot at once: one true",
          raced.filter(Boolean).length,
          1,
        ),
      ];
    },
  },
  {
    id: "schedule.forget-fires",
    run: async (driver: ScheduleDriver) => {
      const key = keyOf("forget");
      const other = keyOf("forget");
      for (const minute of [0, 1, 2]) await driver.recordFire(key, at(minute));
      await driver.recordFire(other, at(0));
      await driver.forgetFires(key, at(1));
      return [
        ...same("a forgotten slot fires again", await driver.recordFire(key, at(0)), true),
        ...same(
          "the slot at `through` was forgotten too",
          await driver.recordFire(key, at(1)),
          true,
        ),
        ...same(
          "a slot after `through` stays recorded",
          await driver.recordFire(key, at(2)),
          false,
        ),
        ...same("another key's slot stays recorded", await driver.recordFire(other, at(0)), false),
      ];
    },
  },
  {
    id: "schedule.watermarks",
    run: async (driver: ScheduleDriver) => {
      const [key, other] = [keyOf("mark"), keyOf("mark")];
      await driver.advance([key, other], at(5));
      await driver.advance([key], at(3));
      await driver.advance([other], at(9));
      await driver.advance([], at(30));
      const marks = await driver.watermarks();
      return [
        // `advance([], 12:30)` ran last: a driver that wrote every key on an empty list fails both checks.
        ...same("advance never moves a watermark back", marks.get(key)?.getTime(), at(5).getTime()),
        ...same("advance moves a watermark forward", marks.get(other)?.getTime(), at(9).getTime()),
      ];
    },
  },
  {
    id: "schedule.claim",
    run: async (driver: ScheduleDriver) => {
      const [left, right] = [scopeOf(), scopeOf()];
      const [mine, theirs] = byId(
        scheduleOf(left),
        scheduleOf(right, { cron: "30 6 * * *", timeZone: "UTC", misfire: Misfire.Skip }),
      ) as [Schedule, Schedule];
      await driver.add(mine);
      await driver.add(theirs);
      const claims = await driver.claim();
      const misses: string[] = [];
      for (const schedule of [mine, theirs]) {
        const claim = claims.find((one) => one.id === schedule.id);
        if (claim === undefined) {
          misses.push(`claim() answers ${schedule.id}: missing`);
          continue;
        }
        misses.push(
          ...same(
            `claim of ${schedule.id} carries what decides its runs`,
            {
              key: claim.key,
              cron: claim.cron,
              timeZone: claim.timeZone,
              misfire: claim.misfire,
              createdAt: claim.createdAt.getTime(),
            },
            {
              key: schedule.key,
              cron: schedule.cron,
              timeZone: schedule.timeZone,
              misfire: schedule.misfire,
              createdAt: schedule.createdAt.getTime(),
            },
          ),
          ...(claim.ownerId === undefined || typeof claim.ownerId === "string"
            ? []
            : [`claim of ${schedule.id} has an owner id that is not a string`]),
          ...("input" in claim ? [`claim of ${schedule.id} carries the input`] : []),
        );
      }
      const order = claims
        .filter((one) => one.id === mine.id || one.id === theirs.id)
        .map((one) => one.id);
      return [...misses, ...same("claim() answers oldest first", order, [mine.id, theirs.id])];
    },
  },
  {
    id: "schedule.transaction",
    run: async (driver: ScheduleDriver) => {
      const [fire, mark] = [keyOf("tx"), keyOf("tx")];
      const failed = await driver
        .transaction(async () => {
          await driver.recordFire(fire, at(0));
          await driver.advance([mark], at(0));
          throw new Error("conformance: the work failed");
        })
        .then(
          () => false,
          () => true,
        );
      const committed = await driver.transaction(() => driver.recordFire(keyOf("tx"), at(0)));
      return [
        ...same("transaction rethrows the work's error", failed, true),
        ...same(
          "a failed transaction leaves no fire behind",
          await driver.recordFire(fire, at(0)),
          true,
        ),
        ...same(
          "a failed transaction leaves no watermark behind",
          (await driver.watermarks()).get(mark),
          undefined,
        ),
        ...same("transaction answers what its work answers", committed, true),
      ];
    },
  },
];
