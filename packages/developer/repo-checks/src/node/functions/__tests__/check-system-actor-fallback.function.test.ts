/**
 * Stackra file contract:
 * Purpose: unit tests of `checkSystemActorFallback` and `isSystemActorSource`: a line that builds a platform actor, picks
 *          it in a conditional or falls back to a platform-actor constant is a finding; comments, comparisons, an action's
 *          `actors` list and a type are not; a reviewed allowance silences a file until it has more lines; tests,
 *          fixtures and the `testing` entry are not read; and every file the repository allows still holds a reviewed
 *          reason.
 * Boundary: test only; pure functions, no disk.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0495 (decision 2, amendment of 2026-12-09); STA-3981.
 */
import assert from "node:assert/strict";

import { test } from "@stackra/testing";

import { SYSTEM_ACTOR_ALLOWED } from "#node/constants/system-actor-allowed.constant";
import { checkSystemActorFallback } from "#node/functions/check-system-actor-fallback.function";
import { isSystemActorSource } from "#node/functions/is-system-actor-source.function";

/** The finding for `line` of `x.ts`. */
const finding = (line: number): string =>
  `x.ts:${line}: a platform actor (ActorKind.System) made in runtime source; refuse the work or run it as a ` +
  "no-grants principal (ActorKind.Anonymous), or, for the platform's own job, list the file in " +
  "SYSTEM_ACTOR_ALLOWED with the reason (ADR 0495, STA-3981)";

test("checkSystemActorFallback: flags the inbox's old fallback, a built actor, a conditional and a constant fallback", () => {
  const src = [
    'const PLATFORM_ACTOR: Actor = Object.freeze({ kind: ActorKind.System, id: "sys_inbox" });',
    "if (stored === undefined) return PLATFORM_ACTOR;",
    "const actor = meta.actor ?? PLATFORM_ACTOR;",
    "const kind = job ? ActorKind.Job : ActorKind.System;",
    "const origin = ctx.actor || SYSTEM_ACTOR;",
    "const SYSTEM_ACTOR = makeActor();",
  ].join("\n");
  assert.deepEqual(checkSystemActorFallback("x.ts", src), [
    finding(1),
    finding(3),
    finding(4),
    finding(5),
    finding(6),
  ]);
});

test("checkSystemActorFallback: comments, comparisons, an actors list and a type are not creations", () => {
  const src = [
    "// a fallback to ActorKind.System would be wrong: kind: ActorKind.System",
    " * `?? PLATFORM_ACTOR` in a doc comment",
    "if (actor.kind === ActorKind.System || actor.kind === ActorKind.Job) return true;",
    "export class X extends Action({ actors: [ActorKind.System, ActorKind.Job] }) {}",
    "readonly actor: typeof ActorKind.Job | typeof ActorKind.System;",
    "const anonymous = { kind: ActorKind.Anonymous, id: 'anon_inbox' };",
    "return actor === PLATFORM_ACTOR;",
  ].join("\n");
  assert.deepEqual(checkSystemActorFallback("x.ts", src), []);
});

test("checkSystemActorFallback: a reviewed allowance covers its lines and no more", () => {
  const one = 'const WORKER = { kind: ActorKind.System, id: "sys_queue_worker" };';
  const allowance = { count: 1, reason: "the worker is the platform" };
  assert.deepEqual(checkSystemActorFallback("x.ts", one, allowance), []);
  assert.deepEqual(
    checkSystemActorFallback("x.ts", `${one}\nconst b = c ?? SYSTEM_ACTOR;`, allowance),
    [finding(1), finding(2)],
  );
});

test("isSystemActorSource: runtime package source, outside tests, fixtures and the testing entry", () => {
  assert.equal(
    isSystemActorSource("packages/runtime/outbox/src/node/services/inbox.service.ts"),
    true,
  );
  assert.equal(isSystemActorSource("packages/runtime/queue/src/core/a.function.ts"), true);
  assert.equal(
    isSystemActorSource(
      "packages/runtime/outbox/src/node/services/__tests__/inbox.service.test.ts",
    ),
    false,
  );
  assert.equal(
    isSystemActorSource("packages/runtime/workflow/src/testing/functions/run-document.function.ts"),
    false,
  );
  assert.equal(isSystemActorSource("packages/runtime/outbox/src/node/a.test.ts"), false);
  assert.equal(
    isSystemActorSource(
      "packages/data/database/src/testing/functions/deliver-in-isolation.function.ts",
    ),
    false,
  );
  assert.equal(isSystemActorSource("packages/runtime/outbox/README.md"), false);
});

test("SYSTEM_ACTOR_ALLOWED: every entry is a runtime source file with a count and a reason", () => {
  for (const [path, allowance] of Object.entries(SYSTEM_ACTOR_ALLOWED)) {
    assert.equal(isSystemActorSource(path), true, path);
    assert.ok(allowance.count > 0, path);
    assert.ok(allowance.reason.length > 40, path);
  }
});
