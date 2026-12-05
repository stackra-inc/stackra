/**
 * Stackra file contract:
 * Purpose: `useDictation()`, the stub of phase 1: the host's dictation port when the public configuration allows it,
 *          or nothing (and the microphone hidden).
 * Boundary: a React hook with no DOM, named apart from `@stackra/ui`'s recorder hook `useVoiceInput` (one home per
 *           exported name). It returns no port when dictation is off, or when the configuration asks for
 *           on-device only (a minor's session) and the port is not on the device: never a cloud fallback (ADR 0538
 *           decision 27). The transcript mode of `VoiceInput` and the adapters come in phase 3.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 25 and 27).
 */
import type { DictationPort } from "#contracts/types/dictation-port.type";
import { useAssistantContext } from "#hooks/use-assistant-context";

/**
 * The dictation port the widget may use, if any.
 *
 * @example
 * const { port, isAvailable } = useDictation();
 * if (isAvailable) showMicrophone(port);
 */
export function useDictation(): {
  readonly port: DictationPort | undefined;
  readonly isAvailable: boolean;
} {
  const { config, dictation } = useAssistantContext();
  const rules = config?.voice.dictation;
  const isAllowed =
    dictation !== undefined &&
    rules?.enabled === true &&
    (!rules.onDeviceOnly || dictation.onDevice);
  return { port: isAllowed ? dictation : undefined, isAvailable: isAllowed };
}
