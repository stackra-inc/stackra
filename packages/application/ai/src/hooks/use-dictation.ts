/**
 * Stackra file contract:
 * Purpose: `useDictation()`, the dictation adapter this person's client may load: the first of the host's adapters
 *          the server's rules allow (`pickDictation`), or nothing, and then the microphone is hidden.
 * Boundary: a React hook with no DOM, named apart from `@stackra/ui`'s recorder hook `useVoiceInput` (one home per
 *           exported name). The rules are the public configuration the server wrote for this person
 *           (`publicConfigFor`), so the client only applies them: a minor's rules are device-only with no `cloud` in
 *           the order, and no cloud adapter can load; there is never a cloud fallback (ADR 0538 decision 27). When
 *           no on-device adapter exists for such a person, `refusal` is `device_only`, so the composer says why.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 25 and 27); STA-3328.
 */
import { pickDictation } from "#client/functions/pick-dictation.function";
import type { DictationPort } from "#contracts/types/dictation-port.type";
import { useAssistantContext } from "#hooks/use-assistant-context";

/**
 * The dictation adapter the server's rules allow, or none (hide the microphone).
 *
 * @example
 * const { port, isAvailable } = useDictation();
 */
export function useDictation(): {
  readonly port: DictationPort | undefined;
  readonly isAvailable: boolean;
  readonly refusal?: "device_only";
} {
  const { config, dictation } = useAssistantContext();
  const ports = dictation === undefined ? [] : Array.isArray(dictation) ? dictation : [dictation];
  // a configuration without a voice section (a bundled partial one) offers no dictation
  const port = pickDictation(ports as readonly DictationPort[], config?.voice?.dictation);
  if (port !== undefined) return { port, isAvailable: true };
  // Dictation is on but must stay on the device and this device has no on-device engine (Firefox, Safari, an old
  // phone): say so, so the composer explains the missing microphone; never fall back to the cloud.
  const rules = config?.voice?.dictation;
  return rules?.enabled === true && rules.onDeviceOnly
    ? { port: undefined, isAvailable: false, refusal: "device_only" }
    : { port: undefined, isAvailable: false };
}
