/**
 * Stackra file contract:
 * Purpose: `useDictation()`, the dictation adapter this person's client may load: the first of the host's adapters
 *          the server's rules allow (`pickDictation`), or nothing, and then the microphone is hidden.
 * Boundary: a React hook with no DOM, named apart from `@stackra/ui`'s recorder hook `useVoiceInput` (one home per
 *           exported name). The rules are the public configuration the server wrote for this person
 *           (`publicConfigFor`), so the client only applies them: a minor's rules are device-only with no `cloud` in
 *           the order, and no cloud adapter can load; there is never a cloud fallback (ADR 0538 decision 27).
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
} {
  const { config, dictation } = useAssistantContext();
  const ports = dictation === undefined ? [] : Array.isArray(dictation) ? dictation : [dictation];
  // a configuration without a voice section (a bundled partial one) offers no dictation
  const port = pickDictation(ports as readonly DictationPort[], config?.voice?.dictation);
  return { port, isAvailable: port !== undefined };
}
