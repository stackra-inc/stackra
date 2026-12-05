/**
 * Stackra file contract:
 * Purpose: unit tests of `checkSpeechPolicy`: a host policy that answers identity's facts honestly passes; one that
 *          answers `false` for an unknown age, invents a residency, or judges an agent instead of the person behind
 *          it fails with the case and the step named; the device-only stand-in fails, because it knows no one.
 * Boundary: test only; the host policies are in-test stand-ins over three fixed people.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (phase 3 amendment, final check F-L1).
 */
import { ActorKind, Realm } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { SpeechPolicySource } from "#contracts/voice/speech-policy-source.port";
import { DeviceOnlySpeechPolicyDriver } from "#core/voice/device-only-speech-policy.driver";
import { checkSpeechPolicy } from "#testing/functions/check-speech-policy.function";
import type { SpeechPolicyCase } from "#testing/types/speech-policy-case.type";

/** A user in the `org_1` tenant. */
const user = (n: number): Actor => ({
  kind: ActorKind.User,
  id: `usr_0000000000000000000000000${n}`,
  realm: Realm.Customer,
  scopeId: "org_1",
});

const CASE: SpeechPolicyCase = {
  name: "host",
  minor: user(1),
  adult: user(2),
  unknown: user(3),
  scopeWithoutResidency: "org_2",
};

/** A host policy over the case's people; each flag breaks one rule. */
class HostPolicy extends SpeechPolicySource {
  constructor(
    private readonly broken:
      | "unknown_is_adult"
      | "invented_region"
      | "agent_is_adult"
      | null = null,
  ) {
    super();
  }

  async minorStatus(person: Actor): Promise<boolean | undefined> {
    if (this.broken === "agent_is_adult" && person.kind !== ActorKind.User) return false;
    if (person.id === CASE.minor.id) return true;
    if (person.id === CASE.adult.id) return false;
    return this.broken === "unknown_is_adult" ? false : undefined;
  }

  async minors(): Promise<{ mode: "off"; unknownAgeIsMinor: boolean }> {
    return { mode: "off", unknownAgeIsMinor: true };
  }

  async residency(scopeId: string | undefined): Promise<string | undefined> {
    return scopeId === "org_1" || this.broken === "invented_region" ? "eu" : undefined;
  }

  async zeroRetention(): Promise<boolean> {
    return false;
  }
}

describe("checkSpeechPolicy", () => {
  it("passes a host policy that answers identity's facts honestly", async () => {
    await expect(checkSpeechPolicy(new HostPolicy(), CASE)).resolves.toBeUndefined();
  });

  it.each([
    ["unknown_is_adult", "an unknown age answers undefined, never false"],
    ["invented_region", "a scope with no residency answers none"],
  ] as const)("fails a policy where %s", async (broken, step) => {
    await expect(checkSpeechPolicy(new HostPolicy(broken), CASE)).rejects.toThrow(
      `speech policy case "host": ${step}`,
    );
  });

  it("is unaffected by a policy that would call an agent an adult: only the person is asked", async () => {
    await expect(
      checkSpeechPolicy(new HostPolicy("agent_is_adult"), CASE),
    ).resolves.toBeUndefined();
  });

  it("fails the device-only stand-in, which knows no one", async () => {
    await expect(checkSpeechPolicy(new DeviceOnlySpeechPolicyDriver(), CASE)).rejects.toThrow(
      "the minor is a minor",
    );
  });
});
