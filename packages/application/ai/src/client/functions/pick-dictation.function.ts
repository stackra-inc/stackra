/**
 * Stackra file contract:
 * Purpose: `pickDictation(ports, rules)`, the dictation adapter a client may load: the first one the server's order
 *          names (`device` is an adapter with `onDevice: true`, `cloud` one without), and only an on-device one when
 *          the rules say device-only; none while dictation is off, without rules, or when nothing fits, which hides
 *          the microphone.
 * Boundary: pure; it applies the rules the server sent (`publicConfigFor`) and can only narrow them: a minor's client
 *           has no `cloud` in its order and `onDeviceOnly` set, so no cloud adapter can load, and there is never a
 *           fallback to the cloud.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 25 and 27); STA-3328.
 */
import type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";
import type { DictationPort } from "#contracts/types/dictation-port.type";

/**
 * The adapter to load, or `undefined` to hide the microphone.
 *
 * @param ports - the adapters the host can offer, in any order.
 * @param rules - the server's dictation rules for this person.
 * @returns the first adapter the rules allow, in the rules' order.
 * @example
 * pickDictation([cloudPort, devicePort], { enabled: true, order: ["cloud", "device"], onDeviceOnly: true }); // devicePort
 */
export function pickDictation(
  ports: readonly DictationPort[],
  rules: AssistantPublicConfig["voice"]["dictation"] | undefined,
): DictationPort | undefined {
  if (rules?.enabled !== true) return undefined;
  for (const source of rules.order) {
    if (source === "cloud" && rules.onDeviceOnly) continue;
    const found = ports.find((port) => port.onDevice === (source === "device"));
    if (found !== undefined) return found;
  }
  return undefined;
}
