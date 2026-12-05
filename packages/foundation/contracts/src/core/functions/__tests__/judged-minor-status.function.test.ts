/**
 * Stackra file contract:
 * Purpose: tests of `judgedPeopleOf` and `judgedMinorStatus`, the strictest reading of identity over a delegation chain
 *          (ADR 0538 decision 27): a child acting for an adult is a minor; a child in the middle of a chain that ends
 *          at a service is a minor; a chain of known adults ending at a person is an adult; a chain ending at a service
 *          with no minor in it, or with a person of unknown age in it, is an unknown age; every user is asked once.
 * Boundary: unit tier, pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 27; the amendment of 2026-12-05 for the joined
 *                     branches).
 */
import { describe, expect, it } from "@stackra/testing";

import { ActorKind } from "#core/enums/actor-kind.enum";
import { Realm } from "#core/enums/realm.enum";
import { judgedMinorStatus } from "#core/functions/judged-minor-status.function";
import { judgedPeopleOf } from "#core/functions/judged-people-of.function";
import type { Actor } from "#core/types/actor.type";

/** A person of `id`, optionally acting for `onBehalfOf`. */
const user = (id: `usr_${string}`, onBehalfOf?: Actor): Actor => ({
  kind: ActorKind.User,
  id,
  realm: Realm.Customer,
  ...(onBehalfOf === undefined ? {} : { onBehalfOf }),
});

/** A service. */
const SERVICE = { kind: ActorKind.Service, id: "svc_1" } as Actor;

/** Identity: `usr_kid` a minor, `usr_mum` and `usr_dad` adults, anyone else unknown. */
const identity = (person: Actor): boolean | undefined =>
  person.id === "usr_kid" ? true : ["usr_mum", "usr_dad"].includes(person.id) ? false : undefined;

describe("judgedMinorStatus", () => {
  it("judges a child acting for an adult as a minor: the strictest wins", () => {
    expect(judgedMinorStatus(user("usr_kid", user("usr_mum")), identity)).toBe(true);
  });

  it("judges a child in the middle of a chain that ends at a service as a minor", () => {
    const agent = {
      kind: ActorKind.Agent,
      id: "agt_1",
      onBehalfOf: user("usr_kid", SERVICE),
    } as Actor;
    expect(judgedMinorStatus(agent, identity)).toBe(true);
  });

  it("judges known adults ending at a person as an adult, and a lone adult too", () => {
    expect(judgedMinorStatus(user("usr_dad", user("usr_mum")), identity)).toBe(false);
    expect(judgedMinorStatus(user("usr_mum"), identity)).toBe(false);
  });

  it("finds an unknown age for a chain ending at a service, or with a person of unknown age", () => {
    expect(judgedMinorStatus(user("usr_mum", SERVICE), identity)).toBeUndefined();
    expect(judgedMinorStatus(user("usr_mum", user("usr_who")), identity)).toBeUndefined();
  });

  it("asks identity about each user in the chain once, nearest first", () => {
    const mum = user("usr_mum");
    const chain = { kind: ActorKind.Agent, id: "agt_1", onBehalfOf: user("usr_dad", mum) } as Actor;
    expect(judgedPeopleOf(chain).map((person) => person.id)).toEqual(["usr_dad", "usr_mum"]);
    const asked: string[] = [];
    judgedMinorStatus(user("usr_mum", user("usr_mum")), (person) => {
      asked.push(person.id);
      return false;
    });
    expect(asked).toEqual(["usr_mum"]);
  });
});
