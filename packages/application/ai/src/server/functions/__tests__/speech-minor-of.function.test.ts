/**
 * Stackra file contract:
 * Purpose: tests of `speechMinorOf` and `AssistantServer.publicConfig`: identity's answer for the person an agent acts
 *          for, a non-user subject and a failing identity, the shared minors rule (strict mode, an unknown age), no
 *          policy bound, and a minor's client configuration with dictation on the device only while an adult's keeps
 *          the cloud; with no policy bound every client's dictation stays on the device.
 * Boundary: test only; the policy is an in-memory object of the `SpeechPolicySource` shape. No network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 26 and 27; the amendment of 2026-12-05 for the
 *                     joined branches).
 */
import { type Actor, ActorKind, Realm } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { assistantConfigOf } from "#core/functions/assistant-config-of.function";
import { speechMinorOf } from "#server/functions/speech-minor-of.function";
import type { AssistantSpeechPolicy } from "#server/types/assistant-speech-policy.type";
import { kit } from "#server/functions/__tests__/assistant-server.fixture";

/** A child the host's identity knows. */
const CHILD: Actor = {
  kind: ActorKind.User,
  id: "usr_kid",
  realm: Realm.Customer,
  scopeId: "scp_1",
};

/** A policy that knows `usr_kid` as a minor and `usr_1` as an adult, in `mode`. */
function policyOf(
  mode: "off" | "strict" = "off",
  unknownAgeIsMinor = true,
): AssistantSpeechPolicy & { readonly asked: string[] } {
  const asked: string[] = [];
  return {
    asked,
    minorStatus: async (person) => {
      asked.push(person.id);
      return person.id === "usr_kid" ? true : person.id === "usr_1" ? false : undefined;
    },
    minors: async () => ({ mode, unknownAgeIsMinor }),
  };
}

/** The kit's configuration with cloud dictation offered to adults. */
const CLOUD = assistantConfigOf({
  id: "kit",
  enabled: true,
  public: {
    voice: { dictation: { enabled: true, order: ["device", "cloud"], onDeviceOnly: false } },
  },
  server: {
    models: { gateway: "mock" },
    persona: { systemPromptRef: "doc.assistant" },
    privacy: { residency: { region: "eu" }, minors: { mode: "off", unknownAgeIsMinor: true } },
  },
} as never);

describe("speechMinorOf", () => {
  it("asks identity about the person an agent acts for", async () => {
    const policy = policyOf();
    const agent: Actor = { kind: ActorKind.Agent, id: "agt_1", onBehalfOf: CHILD };
    await expect(speechMinorOf(policy, { actor: agent })).resolves.toBe(true);
    expect(policy.asked).toEqual(["usr_kid"]);
  });

  it("judges the child at the origin of a two-link chain, and a chain ending at a service as unknown", async () => {
    const policy = policyOf();
    const helper: Actor = { kind: ActorKind.Agent, id: "agt_2", onBehalfOf: CHILD };
    const outer: Actor = { kind: ActorKind.Agent, id: "agt_1", onBehalfOf: helper };
    await expect(speechMinorOf(policy, { actor: outer })).resolves.toBe(true);
    const service = { kind: ActorKind.Service, id: "svc_1" } as Actor;
    const toService: Actor = { kind: ActorKind.Agent, id: "agt_3", onBehalfOf: service };
    await expect(speechMinorOf(policyOf("off", false), { actor: toService })).resolves.toBe(false);
    await expect(speechMinorOf(policy, { actor: toService })).resolves.toBe(true);
    expect(policy.asked).toEqual(["usr_kid"]);
  });

  it("judges a child acting for an adult as a minor: a minor anywhere in the chain wins", async () => {
    const policy = policyOf();
    const childForAdult: Actor = { ...CHILD, onBehalfOf: kit.HUMAN };
    await expect(speechMinorOf(policy, { actor: childForAdult })).resolves.toBe(true);
    expect(policy.asked).toEqual(["usr_kid", "usr_1"]);
  });

  it("treats an adult as an adult in the off mode, and everyone as a minor in the strict mode", async () => {
    await expect(speechMinorOf(policyOf("off"), { actor: kit.HUMAN })).resolves.toBe(false);
    await expect(speechMinorOf(policyOf("strict"), { actor: kit.HUMAN })).resolves.toBe(true);
  });

  it("never asks identity about a non-user subject: an unknown age, decided by unknownAgeIsMinor", async () => {
    const policy = policyOf("off", true);
    const job: Actor = { kind: ActorKind.Job, id: "job_1" } as Actor;
    await expect(speechMinorOf(policy, { actor: job })).resolves.toBe(true);
    await expect(speechMinorOf(policyOf("off", false), { actor: job })).resolves.toBe(false);
    expect(policy.asked).toEqual([]);
  });

  it("answers undefined with no policy, and lets identity's failure propagate", async () => {
    await expect(speechMinorOf(undefined, { actor: kit.HUMAN })).resolves.toBeUndefined();
    const broken: AssistantSpeechPolicy = {
      minorStatus: async () => {
        throw new Error("identity down");
      },
      minors: async () => ({ mode: "off", unknownAgeIsMinor: false }),
    };
    await expect(speechMinorOf(broken, { actor: kit.HUMAN })).rejects.toThrow("identity down");
  });
});

describe("AssistantServer.publicConfig", () => {
  it("keeps a minor's dictation on the device and gives an adult the cloud", async () => {
    const { server } = await kit.serverOf([], { config: CLOUD, speechPolicy: policyOf() });
    const child = await server.publicConfig({ actor: CHILD });
    expect(child.voice.dictation).toEqual({ enabled: true, order: ["device"], onDeviceOnly: true });
    const adult = await server.publicConfig({ actor: kit.HUMAN });
    expect(adult.voice.dictation).toEqual({
      enabled: true,
      order: ["device", "cloud"],
      onDeviceOnly: false,
    });
  });

  it("keeps dictation on the device for everyone without a policy, even when unknown ages count as adults", async () => {
    const lenient = {
      ...CLOUD,
      server: {
        ...CLOUD.server,
        privacy: { ...CLOUD.server.privacy, minors: { mode: "off", unknownAgeIsMinor: false } },
      },
    } as typeof CLOUD;
    for (const config of [CLOUD, lenient]) {
      const { server } = await kit.serverOf([], { config });
      const answered = await server.publicConfig({ actor: kit.HUMAN });
      expect(answered.voice.dictation.onDeviceOnly).toBe(true);
      expect(answered.voice.dictation.order).not.toContain("cloud");
    }
  });
});
