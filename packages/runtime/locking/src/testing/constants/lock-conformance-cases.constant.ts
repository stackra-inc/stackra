/**
 * Stackra file contract:
 * Purpose: `LOCK_CONFORMANCE_CASES`, the rules of the `LockDriver` port as runnable cases: one holder per key across
 *          processes, a key set taken all or none, fencing tokens that only grow, renewal of a live lease only,
 *          release of its own lease only, and a lease that lapses after its ttl.
 * Boundary: test code only, in the `./testing` entry, vendor-neutral and free of any test framework. Every case takes
 *           two drivers over one store (two processes, or two isolates of one Worker), keys unique to the run, and
 *           holders the runner always ends, so a failed case never leaves a transaction or a lease behind. Holds that
 *           must not lapse take a minute; the lapse cases take `lapse` and wait it out with `elapse` plus half again.
 * Runtime: isomorphic
 * Governing contract: ADR 0149 (decisions 1 to 3); ADR 0103 (decisions 1 and 2); ADR 0142; ADR 0542 (conformance
 *                     plan).
 */
import { Duration } from "@stackra/contracts";

import type { LockConformanceCase } from "#testing/types/lock-conformance-case.type";
import type { LockConformanceContext } from "#testing/types/lock-conformance-context.type";

/** A hold that outlives every case: a minute. */
const LONG = Duration.minutes(1);

/** `[rule]` when `held` is false, else nothing. */
const unless = (held: boolean, rule: string): string[] => (held ? [] : [rule]);

/** How long a lapse case waits: the lease plus half of it again, so a coarse clock still sees it lapsed. */
const pastLapse = (context: LockConformanceContext): number =>
  Math.ceil(Duration.toMilliseconds(context.lapse) * 1.5);

/** The lock rules. */
export const LOCK_CONFORMANCE_CASES: readonly LockConformanceCase[] = [
  {
    id: "lock.exclusive",
    run: async (context) => {
      const [a, b] = [await context.make(), await context.make()];
      const key = context.key("exclusive");
      const first = await context.hold(a, [key], "owner-a", LONG);
      if (first.lease === undefined) return ["a free key was not acquired"];
      const rival = await context.hold(b, [key], "owner-b", LONG);
      const misses = unless(rival.lease === undefined, "another owner acquired a held key");
      await rival.end();
      await first.end();
      const after = await context.hold(b, [key], "owner-b", LONG);
      misses.push(
        ...unless(after.lease !== undefined, "a released key was not acquired by another owner"),
      );
      return misses;
    },
  },
  {
    id: "lock.all-or-none",
    run: async (context) => {
      const [a, b] = [await context.make(), await context.make()];
      const free = context.key("set-a");
      const busy = context.key("set-b");
      const blocker = await context.hold(a, [busy], "owner-a", LONG);
      if (blocker.lease === undefined) return ["a free key was not acquired"];
      const both = await context.hold(b, [free, busy], "owner-b", LONG);
      const misses = unless(both.lease === undefined, "a key set with one held key was acquired");
      await both.end();
      const single = await context.hold(b, [free], "owner-c", LONG);
      misses.push(
        ...unless(single.lease !== undefined, "a refused key set kept a key it had taken"),
      );
      await single.end();
      await blocker.end();
      const pair = await context.hold(a, [free, busy], "owner-d", LONG);
      misses.push(
        ...unless(
          JSON.stringify(pair.lease?.keys) === JSON.stringify([free, busy]),
          "a free key set was not acquired with its keys in order",
        ),
      );
      return misses;
    },
  },
  {
    id: "lock.fencing",
    run: async (context) => {
      const drivers = [await context.make(), await context.make()];
      const key = context.key("fencing");
      const other = context.key("fencing-other");
      const tokens: number[] = [];
      for (const [index, keys] of [[key], [key], [key, other], [key]].entries()) {
        const driver = drivers[index % 2];
        if (driver === undefined) return ["no driver was made"];
        // oxlint-disable-next-line no-await-in-loop -- each lease follows the one before it, as successive holders do
        const held = await context.hold(driver, keys, `owner-${index}`, LONG);
        if (held.lease === undefined) return [`free keys were not acquired on lease ${index + 1}`];
        tokens.push(held.lease.token);
        // oxlint-disable-next-line no-await-in-loop -- the next holder takes the key only once this one let go
        await held.end();
      }
      const misses = unless(
        tokens.every((token) => Number.isFinite(token)),
        `a token was not a finite number: ${tokens.join(", ")}`,
      );
      misses.push(
        ...unless(
          tokens.every((token, index) => index === 0 || token > (tokens[index - 1] ?? token)),
          `tokens did not grow from lease to lease: ${tokens.join(", ")}`,
        ),
      );
      return misses;
    },
  },
  {
    id: "lock.renew",
    run: async (context) => {
      const [a, b] = [await context.make(), await context.make()];
      const key = context.key("renew");
      const held = await context.hold(a, [key], "owner-a", context.lapse);
      const { lease } = held;
      if (lease === undefined) return ["a free key was not acquired"];
      const misses = unless(await a.renew(lease, LONG), "a live lease was not renewed");
      await context.elapse(pastLapse(context));
      const rival = await context.hold(b, [key], "owner-b", LONG);
      misses.push(...unless(rival.lease === undefined, "a renewed lease lapsed at its first ttl"));
      await rival.end();
      await held.end();
      misses.push(...unless(!(await a.renew(lease, LONG)), "a released lease was renewed"));
      const short = await context.hold(a, [context.key("renew-lapsed")], "owner-a", context.lapse);
      if (short.lease === undefined) return [...misses, "a free key was not acquired"];
      await context.elapse(pastLapse(context));
      misses.push(...unless(!(await a.renew(short.lease, LONG)), "a lapsed lease was renewed"));
      return misses;
    },
  },
  {
    id: "lock.release-own",
    run: async (context) => {
      const [a, b] = [await context.make(), await context.make()];
      const key = context.key("release-own");
      const first = await context.hold(a, [key], "owner-a", LONG);
      const stale = first.lease;
      if (stale === undefined) return ["a free key was not acquired"];
      await first.end();
      const second = await context.hold(b, [key], "owner-b", LONG);
      if (second.lease === undefined) return ["a released key was not acquired"];
      await a.within(() => a.release(stale));
      const rival = await context.hold(a, [key], "owner-c", LONG);
      const misses = unless(rival.lease === undefined, "a stale lease freed another owner's lock");
      await rival.end();
      await second.end();
      const again = await context.hold(a, [key], "owner-a", LONG);
      if (again.lease === undefined) return [...misses, "a released key was not acquired"];
      await a.within(() => a.release(stale));
      const intruder = await context.hold(b, [key], "owner-b", LONG);
      misses.push(
        ...unless(
          intruder.lease === undefined,
          "a stale lease freed a newer lease of the same owner",
        ),
      );
      return misses;
    },
  },
  {
    id: "lock.ttl",
    run: async (context) => {
      const [a, b] = [await context.make(), await context.make()];
      const key = context.key("ttl");
      const held = await context.hold(a, [key], "owner-a", context.lapse);
      if (held.lease === undefined) return ["a free key was not acquired"];
      await context.elapse(pastLapse(context));
      const after = await context.hold(b, [key], "owner-b", LONG);
      return unless(
        after.lease !== undefined,
        "a lease not renewed still held its key after its ttl",
      );
    },
  },
];
