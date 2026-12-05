/**
 * Stackra file contract:
 * Purpose: tests of `judgedPersonOf`, the person every minors check judges (ADR 0538 decision 27): a single user is
 *          judged as themself; a two-link chain (an agent acting through an agent for a child) is judged as the child at
 *          its origin; a chain that ends at a service, and a non-user alone, have no person (an unknown age).
 * Boundary: unit tier, pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 27; the amendment of 2026-12-05 for the joined
 *                     branches).
 */
import { describe, expect, it } from "@stackra/testing";

import { ActorKind } from "#core/enums/actor-kind.enum";
import { Realm } from "#core/enums/realm.enum";
import { judgedPersonOf } from "#core/functions/judged-person-of.function";
import type { Actor } from "#core/types/actor.type";

/** A child identity knows. */
const CHILD: Actor = { kind: ActorKind.User, id: "usr_kid", realm: Realm.Customer };

describe("judgedPersonOf", () => {
  it("judges a single user as themself", () => {
    expect(judgedPersonOf(CHILD)).toBe(CHILD);
  });

  it("judges a two-link chain as the child at its origin", () => {
    const helper = { kind: ActorKind.Agent, id: "agt_2", onBehalfOf: CHILD } as Actor;
    const outer = { kind: ActorKind.Agent, id: "agt_1", onBehalfOf: helper } as Actor;
    expect(judgedPersonOf(outer)).toBe(CHILD);
  });

  it("finds no person when the chain ends at a service, or for a non-user alone", () => {
    const service = { kind: ActorKind.Service, id: "svc_1" } as Actor;
    const agent = { kind: ActorKind.Agent, id: "agt_1", onBehalfOf: service } as Actor;
    expect(judgedPersonOf(agent)).toBeUndefined();
    expect(judgedPersonOf(service)).toBeUndefined();
  });
});
