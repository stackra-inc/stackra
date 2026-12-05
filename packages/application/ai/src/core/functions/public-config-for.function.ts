/**
 * Stackra file contract:
 * Purpose: `publicConfigFor(config, person)`, the public half of the configuration one person's client receives, with
 *          the dictation rules `voiceRulesFor` decided for that person written in: a minor's client gets
 *          `onDeviceOnly: true` and no `cloud` in the order, so it never even sees a cloud option.
 * Boundary: pure and server-side; the effective configuration is not changed. Send the result, never
 *           `config.public`, to a client.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 25 to 27 and 31); STA-3328.
 */
import type { AssistantConfig } from "#contracts/config/assistant-config.type";
import type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";
import { voiceRulesFor } from "#core/functions/voice-rules-for.function";

/**
 * The public configuration for one person's client.
 *
 * @param config - the effective configuration.
 * @param person - the person's minor status from identity, or left out when unknown.
 * @returns the public half with the person's dictation rules.
 * @example
 * publicConfigFor(config, { minor: true }).voice.dictation.onDeviceOnly; // true
 */
export function publicConfigFor(
  config: AssistantConfig,
  person: { readonly minor?: boolean | undefined },
): AssistantPublicConfig {
  const { dictation } = voiceRulesFor(config, person);
  return { ...config.public, voice: { ...config.public.voice, dictation } };
}
