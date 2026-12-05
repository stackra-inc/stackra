/**
 * Stackra file contract:
 * Purpose: `judgedMinorStatus(actor, answerOf)`, identity's answer for a call, read with the strictest rule over every
 *          person in its delegation chain (`judgedPeopleOf`): `true` when any of them is a known minor; `undefined`
 *          (an unknown age) when the chain's origin is not a person (`judgedPersonOf`) or any person's age is unknown;
 *          `false` only when every person is a known adult and the origin is one of them.
 * Boundary: pure over identity's answers; `answerOf` is asked only about the users in the chain. The result is the
 *           `known` that `treatedAsMinor` takes. The one reading the assistant server (`speechMinorOf`), the speech
 *           service (`speechFactsOf`) and the model gateways (`termsFactsOf`) share; an async identity is asked first
 *           and its answers passed in.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 27; the amendment of 2026-12-05 for the joined branches).
 */
import { judgedPeopleOf } from "#core/functions/judged-people-of.function";
import { judgedPersonOf } from "#core/functions/judged-person-of.function";
import type { Actor } from "#core/types/actor.type";

/**
 * Identity's answer for `actor`'s call, strictest first.
 *
 * @param actor - the verified actor of the call.
 * @param answerOf - identity's answer for one person: `true` a minor, `false` an adult, `undefined` unknown.
 * @returns `true`, `false`, or `undefined` for an unknown age.
 * @example
 * judgedMinorStatus(childActingForAdult, (person) => person.id === child.id); // true
 */
export function judgedMinorStatus(
  actor: Actor,
  answerOf: (person: Actor) => boolean | undefined,
): boolean | undefined {
  const answers = new Set(judgedPeopleOf(actor).map(answerOf));
  if (answers.has(true)) return true;
  if (judgedPersonOf(actor) === undefined || answers.has(undefined)) return undefined;
  return false;
}
