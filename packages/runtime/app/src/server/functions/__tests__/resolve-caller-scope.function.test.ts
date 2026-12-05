/**
 * Stackra file contract:
 * Purpose: unit tests of `resolveCallerScope`, the one scope resolution every server transport asks, as a transport
 *          that is not a plain request calls it (a socket's verified caller, a realtime subscribe token, an MCP
 *          gateway's or an AI run's tool call): the verified actor and the scope path its client asked for, if any. A
 *          caller whose token names a scope acts there; one with no claim acts in its one granted scope; one with
 *          several grants acts where it asked, only inside a grant; a forged path, or none among several grants, is the
 *          `scope_unresolved` refusal; tenant B's caller asking for tenant A stays in tenant B; an anonymous visitor,
 *          an API key and a service without the chain get `undefined`, nothing to resolve.
 * Boundary: test only; the service is the shared scoped fixture (`scoped-service.fixture.ts`), so this path and the
 *           HTTP paths are tested against one fixture.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0327 (decision 7 and its amendment of 2026-12-05);
 *                     security-tenancy-isolation-test (tenant B never reaches tenant A); STA-3274.
 */
import { ActorKind } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { ScopeUnresolvedError } from "@stackra/scope";
import { describe, expect, it } from "@stackra/testing";

import {
  A_USER,
  ACME,
  B_USER,
  containerOf,
  GLOBEX,
  ONE_GRANT,
  RecordingDatabase,
  refOf,
  ROOT_PATH,
  scopedContainer,
  TWO_GRANTS,
} from "#server/__tests__/fixtures/scoped-service.fixture";
import { resolveCallerScope } from "#server/functions/resolve-caller-scope.function";

/** The refusal `work` rejects with, or undefined when it resolves. */
const refusalOf = (work: Promise<unknown>): Promise<unknown> =>
  work.then(
    () => undefined,
    (error: unknown) => error,
  );

describe(resolveCallerScope, () => {
  it("gives a socket's caller whose token names a scope that scope, asked for nothing", async () => {
    await expect(resolveCallerScope(scopedContainer(), A_USER)).resolves.toEqual(refOf(ACME));
  });

  it("gives a caller with no scope claim the one scope it holds grants in", async () => {
    await expect(resolveCallerScope(scopedContainer(), ONE_GRANT)).resolves.toEqual(refOf(ACME));
  });

  it("takes the scope a caller with several grants asks for, only inside its grants", async () => {
    await expect(resolveCallerScope(scopedContainer(), TWO_GRANTS, GLOBEX.path)).resolves.toEqual(
      refOf(GLOBEX),
    );
    for (const requested of [undefined, ROOT_PATH, "platform.initech", "platform.*"]) {
      const refused = await refusalOf(resolveCallerScope(scopedContainer(), TWO_GRANTS, requested));
      expect(isRefusal(refused, ScopeUnresolvedError)).toBe(true);
    }
  });

  it("refuses tenant B's caller asking for tenant A, never serving it in tenant B instead (review R1)", async () => {
    for (const requested of [ACME.path, `${ACME.path}.riyadh`]) {
      const refused = await refusalOf(resolveCallerScope(scopedContainer(), B_USER, requested));
      expect(isRefusal(refused, ScopeUnresolvedError)).toBe(true);
    }
  });

  it("resolves inside one session over exactly the caller's grants", async () => {
    const database = new RecordingDatabase();
    await resolveCallerScope(scopedContainer(database), TWO_GRANTS, ACME.path);
    // the rolled-back read of the grants' current nodes over the root label, then the grants session
    expect(database.sessions).toEqual([[ROOT_PATH], [ACME.path, GLOBEX.path]]);
  });

  it("has nothing to resolve for an anonymous visitor, an API key or a service without the chain", async () => {
    const visitor: Actor = { kind: ActorKind.Anonymous, id: "anon_01j9z3k4m5n6p7q8r9s0t1v2w1" };
    const key: Actor = { kind: ActorKind.ApiClient, id: "usr_01j9z3k4m5n6p7q8r9s0t1v2w9" };
    await expect(
      resolveCallerScope(scopedContainer(), visitor, ACME.path),
    ).resolves.toBeUndefined();
    await expect(resolveCallerScope(scopedContainer(), key, ACME.path)).resolves.toBeUndefined();
    await expect(
      resolveCallerScope(containerOf(new Map()), A_USER, GLOBEX.path),
    ).resolves.toBeUndefined();
  });
});
