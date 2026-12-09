/**
 * Stackra file contract:
 * Purpose: unit tests of `servedCallOptions`, the scope step of every generated endpoint: a bearer whose token names a
 *          scope acts there; a bearer with no scope claim acts in the one scope its principal holds grants in; a
 *          principal with several grants acts where its `X-Scope-Path` names, only inside a grant; a forged scope (a
 *          header outside every grant, tenant B naming tenant A) never widens the call, and an unresolved one is the
 *          `scope_unresolved` refusal (403), never a call with no scope. The chain runs in a session over the caller's
 *          grants when the service has a database. An anonymous visitor, an API key and a service without the chain
 *          keep their options as they were.
 * Boundary: test only; the service is the shared scoped fixture (`scoped-service.fixture.ts`): the real
 *           `ChainScopeResolverDriver` over a memory tree with no root node, stand-in grants and a database stand-in
 *           that records each session. Row security itself is tested by `resolveRequestScope`'s own tests.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0327 (decision 7 and its amendment of 2026-12-05); ADR 0098;
 *                     security-tenancy-isolation-test (tenant B never reaches tenant A); STA-3274.
 */
import { CallOriginKind } from "@stackra/actions/contracts";
import { ActorKind, AssuranceLevel, Enum } from "@stackra/contracts";
import type { Actor, ScopeRef } from "@stackra/contracts";
import { ErrorKind, isRefusal } from "@stackra/errors";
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
  ROOT_PATH,
  scopedContainer as serviceContainer,
  TWO_GRANTS,
} from "#server/__tests__/fixtures/scoped-service.fixture";
import { servedCallOptions } from "#server/functions/served-call-options.function";
import type { KeyCallOptions } from "#server/types/key-call-options.type";

/** A served request, with an `X-Scope-Path` header when `header` is given. */
const requestWith = (header?: string): Request =>
  new Request("http://encore/app/notes", {
    method: "POST",
    headers: header === undefined ? {} : { "X-Scope-Path": header },
  });

/** The `scope` the call options carry for `actor`'s request. */
async function scopeOf(actor: Actor, header?: string): Promise<ScopeRef | undefined> {
  return (await servedCallOptions(serviceContainer(), actor, requestWith(header), undefined))
    ?.scope;
}

describe(servedCallOptions, () => {
  it("gives a bearer with a scope claim the scope its token names", async () => {
    await expect(scopeOf(A_USER)).resolves.toEqual({ id: ACME.id, path: ACME.path });
  });

  it("gives a bearer with no scope claim the one scope its principal holds grants in", async () => {
    await expect(scopeOf(ONE_GRANT)).resolves.toEqual({ id: ACME.id, path: ACME.path });
  });

  it("takes a principal's explicit scope choice among several grants, checked against them", async () => {
    await expect(scopeOf(TWO_GRANTS, GLOBEX.path)).resolves.toEqual({
      id: GLOBEX.id,
      path: GLOBEX.path,
    });
    await expect(scopeOf(TWO_GRANTS, ACME.path)).resolves.toEqual({
      id: ACME.id,
      path: ACME.path,
    });
  });

  it("refuses a forged scope with scope_unresolved, a 403 that names itself", async () => {
    for (const header of [undefined, ROOT_PATH, "platform.initech"]) {
      const refused = await scopeOf(TWO_GRANTS, header).catch((error: unknown) => error);
      expect(isRefusal(refused, ScopeUnresolvedError)).toBe(true);
      if (!isRefusal(refused, ScopeUnresolvedError)) continue;
      expect(Enum.meta(ErrorKind, refused.kind).httpStatus).toBe(403);
      expect(refused.toEnvelope()).toMatchObject({
        code: "scope_unresolved",
        category: "forbidden",
      });
    }
  });

  it("refuses tenant B's user naming tenant A, never serving it in tenant B instead (review R1)", async () => {
    for (const header of [ACME.path, `${ACME.path}.riyadh`, ROOT_PATH]) {
      const refused = await scopeOf(B_USER, header).catch((error: unknown) => error);
      expect(isRefusal(refused, ScopeUnresolvedError)).toBe(true);
    }
    await expect(scopeOf(B_USER, GLOBEX.path)).resolves.toEqual({
      id: GLOBEX.id,
      path: GLOBEX.path,
    });
  });

  it("resolves inside one session over exactly the caller's grants", async () => {
    const database = new RecordingDatabase();
    await servedCallOptions(
      serviceContainer(database),
      TWO_GRANTS,
      requestWith(GLOBEX.path),
      undefined,
    );
    // the rolled-back read of the grants' current nodes over the root label, then the grants session
    expect(database.sessions).toEqual([[ROOT_PATH], [ACME.path, GLOBEX.path]]);
  });

  it("resolves without a session when the service has no database", async () => {
    const options = await servedCallOptions(
      serviceContainer(undefined),
      A_USER,
      requestWith(),
      undefined,
    );
    expect(options).toEqual({ scope: { id: ACME.id, path: ACME.path } });
  });

  it("leaves an anonymous visitor's call and an API key's options as they were", async () => {
    const container = serviceContainer();
    const visitor: Actor = { kind: ActorKind.Anonymous, id: "anon_01j9z3k4m5n6p7q8r9s0t1v2w1" };
    await expect(
      servedCallOptions(container, visitor, requestWith(ACME.path), undefined),
    ).resolves.toBeUndefined();
    const key: KeyCallOptions = {
      credential: {
        kind: "api_key",
        id: "key_01j9z3k4m5n6p7q8r9s0t1v2w1",
        scopes: [],
        publishable: false,
      },
      origin: { kind: CallOriginKind.ApiKey, id: "key_01j9z3k4m5n6p7q8r9s0t1v2w1" },
      sandbox: false,
    };
    const client: Actor = { kind: ActorKind.ApiClient, id: "usr_01j9z3k4m5n6p7q8r9s0t1v2w9" };
    await expect(servedCallOptions(container, client, requestWith(), key)).resolves.toBe(key);
  });

  it("leaves the options as they were in a service that binds no resolver chain", async () => {
    await expect(
      servedCallOptions(containerOf(new Map()), A_USER, requestWith(GLOBEX.path), undefined),
    ).resolves.toBeUndefined();
  });

  it("adds the verified assurance beside the scope, and alone where no chain is bound (STA-3978)", async () => {
    const assurance = {
      amr: ["pwd", "otp"],
      authTime: new Date("2026-12-09T10:00:00.000Z"),
      level: AssuranceLevel.Aal2,
    };
    await expect(
      servedCallOptions(serviceContainer(), A_USER, requestWith(), undefined, assurance),
    ).resolves.toEqual({ scope: { id: ACME.id, path: ACME.path }, assurance });
    await expect(
      servedCallOptions(containerOf(new Map()), A_USER, requestWith(), undefined, assurance),
    ).resolves.toEqual({ assurance });
  });
});
