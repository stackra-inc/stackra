/**
 * Stackra file contract:
 * Purpose: tests of the minors gate on the server (STA-3328, ADR 0538 decision 27): `voiceRulesFor` keeps dictation on
 *          the device and allows no cloud speech for a known minor (whatever the mode), for everyone in strict mode,
 *          for an unknown age whenever `unknownAgeIsMinor` is set (the off mode too, review H1), and where the product
 *          itself is device-only; an adult in the off mode may use the cloud when the order
 *          offers it. `publicConfigFor` writes those rules into the public half the client receives, dropping `cloud`
 *          from the order, so the client never even sees a cloud option for a minor.
 * Boundary: unit tier, pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 25 to 27); STA-3328.
 */
import { describe, expect, it } from "@stackra/testing";

import { assistantConfigOf } from "#core/functions/assistant-config-of.function";
import { publicConfigFor } from "#core/functions/public-config-for.function";
import { voiceRulesFor } from "#core/functions/voice-rules-for.function";

/** The server half every product needs. */
const SERVER = {
  persona: { systemPromptRef: "shop.assistant@1" },
  models: { gateway: "mock", maxSteps: 8, reasoning: "summary" as const, text: "stream" as const },
  tools: { allow: ["orders.list"] },
  privacy: { residency: { region: "eu" } },
};

/** A product that offers device and cloud dictation, minors mode as given. */
const product = (mode: "off" | "strict", onDeviceOnly = false, unknownAgeIsMinor = true) =>
  assistantConfigOf({
    id: "app.shop",
    enabled: true,
    public: { voice: { dictation: { enabled: true, order: ["device", "cloud"], onDeviceOnly } } },
    server: {
      ...SERVER,
      privacy: { residency: { region: "eu" }, minors: { mode, unknownAgeIsMinor } },
    },
  });

describe("voiceRulesFor", () => {
  it("lets an adult use the cloud when the order offers it", () => {
    expect(voiceRulesFor(product("off"), { minor: false })).toEqual({
      dictation: { enabled: true, order: ["device", "cloud"], onDeviceOnly: false },
      cloudSpeech: true,
    });
  });

  it.each([
    ["a known minor in the off mode", product("off"), { minor: true }],
    ["anyone in the strict mode", product("strict"), { minor: false }],
    ["an unknown age in the strict mode", product("strict"), {}],
    ["an unknown age in the off mode, treated as a minor by default", product("off"), {}],
    ["anyone where the product is device-only", product("off", true), { minor: false }],
  ] as const)("keeps %s on the device with no cloud speech", (_name, config, person) => {
    const rules = voiceRulesFor(config, person);
    expect(rules.cloudSpeech).toBe(false);
    expect(rules.dictation).toMatchObject({ onDeviceOnly: true, order: ["device"] });
  });

  it("lets an unknown age use the cloud only where the product does not treat it as a minor", () => {
    expect(voiceRulesFor(product("off", false, false), {}).cloudSpeech).toBe(true);
  });

  it("allows no cloud speech while dictation is off", () => {
    const config = assistantConfigOf({
      id: "app.shop",
      enabled: true,
      public: { voice: { dictation: { enabled: false, order: ["cloud"], onDeviceOnly: false } } },
      server: SERVER,
    });
    expect(voiceRulesFor(config, { minor: false }).cloudSpeech).toBe(false);
  });
});

describe("publicConfigFor", () => {
  it("sends a minor's client a device-only dictation with no cloud in the order", () => {
    const config = product("off");
    const sent = publicConfigFor(config, { minor: true });
    expect(sent.voice.dictation).toEqual({ enabled: true, order: ["device"], onDeviceOnly: true });
    expect(config.public.voice.dictation.order).toEqual(["device", "cloud"]);
  });

  it("sends an adult's client the product's dictation unchanged", () => {
    expect(publicConfigFor(product("off"), { minor: false }).voice.dictation.order).toEqual([
      "device",
      "cloud",
    ]);
  });
});
