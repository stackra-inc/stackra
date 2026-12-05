/**
 * Stackra file contract:
 * Purpose: `voiceRulesFor(config, person)`, the dictation rules and the cloud speech verdict for one person, decided on
 *          the server: a known minor (whatever the minors mode), everyone in the strict mode, a person of unknown age
 *          whenever `unknownAgeIsMinor` is set (the off mode too), and everyone where the product is device-only get
 *          dictation on the device only and no cloud speech; an adult gets the product's order, and cloud speech when
 *          it is on and offered.
 * Boundary: pure and server-side: the person's minor status comes from the host's identity (the same answer
 *           `termsFactsOf` reads), never from the client. The client only ever receives the result
 *           (`publicConfigFor`) and cannot widen it; the cloud `Speech` drivers check the same verdict again. There is
 *           never a cloud fallback for a minor.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 25 to 27; the owner's answer 5: dictation runs on the device only for
 *                     minors); STA-3328.
 */
import { treatedAsMinor } from "@stackra/contracts";

import type { AssistantConfig } from "#contracts/config/assistant-config.type";
import type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";

/**
 * The voice rules for one person.
 *
 * @param config - the effective configuration (after `effectiveConfig`).
 * @param person - the person's minor status from identity: `true`, `false`, or left out when the age is unknown
 *   (then `unknownAgeIsMinor` decides).
 * @returns the dictation rules for the client and whether cloud speech may run for this person.
 * @example
 * voiceRulesFor(config, { minor: true }).cloudSpeech; // false
 */
export function voiceRulesFor(
  config: AssistantConfig,
  person: { readonly minor?: boolean | undefined },
): {
  readonly dictation: AssistantPublicConfig["voice"]["dictation"];
  readonly cloudSpeech: boolean;
} {
  const product = config.public.voice.dictation;
  // One rule with the speech service and the gateways: a known minor, everyone in strict mode, and an unknown age
  // whenever `unknownAgeIsMinor` is set (in the off mode too).
  const deviceOnly =
    product.onDeviceOnly || treatedAsMinor(person.minor, config.server.privacy.minors);
  const order = deviceOnly ? product.order.filter((source) => source !== "cloud") : product.order;
  return {
    dictation: { enabled: product.enabled, order, onDeviceOnly: deviceOnly },
    cloudSpeech: product.enabled && !deviceOnly && order.includes("cloud"),
  };
}
