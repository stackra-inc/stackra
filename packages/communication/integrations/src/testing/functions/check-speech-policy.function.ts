/**
 * Stackra file contract:
 * Purpose: `checkSpeechPolicy(policy, recorded)`, the conformance check a host runs against its `SpeechPolicySource`
 *          driver: identity answers `true` for the minor, `false` for the adult and `undefined` (never `false`) for
 *          the unknown age; the minors mode, residency and retention answers have their shapes; a scope with no
 *          residency answers none (no region is invented); and, through the same facts `SpeechService` enforces, a
 *          child stays a minor when an agent or a service acts for them, and an agent with no person behind it is an
 *          unknown age (a minor whenever the mode says an unknown age is one).
 * Boundary: names no host and asserts the port's contract only, with the host's own fixtures (`SpeechPolicyCase`).
 *           Throws a `TypeError` naming the case and the step on the first difference, so it runs under any test
 *           runner. `./testing` only (ADR 0269 decision 3).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27; phase 3 amendment, final check F-L1); ADR 0269 (decision 3).
 */
import { ActorKind } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";

import type { SpeechPolicySource } from "#contracts/voice/speech-policy-source.port";
import { speechFactsOf } from "#core/voice/speech-facts-of.function";
import type { SpeechPolicyCase } from "#testing/types/speech-policy-case.type";

/** Throws unless `ok`, naming the case and the step. */
function expectThat(recorded: SpeechPolicyCase, step: string, ok: boolean): void {
  if (!ok) throw new TypeError(`speech policy case "${recorded.name}": ${step}`);
}

/**
 * Runs the speech policy conformance check against a host's driver.
 *
 * @param policy - the host's `SpeechPolicySource` driver, over its test identity and configuration.
 * @param recorded - the host's fixtures.
 * @throws TypeError naming the case and the first step the driver fails.
 * @example
 * await checkSpeechPolicy(new OsSpeechPolicySourceDriver(identity, settings), { name: "os", minor, adult, unknown });
 */
export async function checkSpeechPolicy(
  policy: SpeechPolicySource,
  recorded: SpeechPolicyCase,
): Promise<void> {
  const { minor, adult, unknown } = recorded;
  expectThat(recorded, "the minor is a minor", (await policy.minorStatus(minor)) === true);
  expectThat(recorded, "the adult is an adult", (await policy.minorStatus(adult)) === false);
  expectThat(
    recorded,
    "an unknown age answers undefined, never false",
    (await policy.minorStatus(unknown)) === undefined,
  );
  const scope = minor.scopeId;
  const minors = await policy.minors(scope);
  expectThat(
    recorded,
    "the minors mode is off or strict, with a boolean unknownAgeIsMinor",
    (minors.mode === "off" || minors.mode === "strict") &&
      typeof minors.unknownAgeIsMinor === "boolean",
  );
  const region = await policy.residency(scope);
  expectThat(
    recorded,
    "the residency is a region code or undefined",
    region === undefined || (typeof region === "string" && region.length > 0),
  );
  expectThat(
    recorded,
    "zero retention is a boolean",
    typeof (await policy.zeroRetention(scope)) === "boolean",
  );
  if (recorded.scopeWithoutResidency !== undefined)
    expectThat(
      recorded,
      "a scope with no residency answers none",
      (await policy.residency(recorded.scopeWithoutResidency)) === undefined,
    );
  // The facts SpeechService enforces: the person behind an agent or a service is the one judged.
  for (const kind of [ActorKind.Agent, ActorKind.Service] as const) {
    const delegate: Actor = { kind, id: `${kind}_conformance`, onBehalfOf: minor };
    const facts = await speechFactsOf(policy, delegate, scope);
    expectThat(recorded, `a ${kind} acting for the minor is refused as a minor`, facts.minor);
  }
  const alone: Actor = { kind: ActorKind.Agent, id: "agent_conformance" };
  const agentFacts = await speechFactsOf(policy, alone, scope);
  expectThat(
    recorded,
    "an agent with no person behind it is an unknown age",
    agentFacts.minor === (minors.mode === "strict" || minors.unknownAgeIsMinor),
  );
}
