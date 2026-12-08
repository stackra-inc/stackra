/**
 * Stackra file contract:
 * Purpose: `purposeStringsOf(expo)`, the iOS purpose strings an Expo config will carry after prebuild: the
 *          `NS…UsageDescription` strings of `ios.infoPlist`, then the ones the config plugins write from their options
 *          (`PLUGIN_PURPOSE_OPTIONS`). A plugin option set to `false` removes its key at prebuild, so it removes the key
 *          here too, even when `ios.infoPlist` set it. An empty string counts as missing.
 * Boundary: pure: reads the `expo` block of `app.json` (or the config `expoConfigOf` returns) and returns key to string.
 * Runtime: node
 * Governing contract: STA-3692.
 */
import { PLUGIN_PURPOSE_OPTIONS } from "#node/constants/plugin-purpose-options.constant";

/** An object's own fields, or an empty object for anything else. */
function fieldsOf(value: unknown): Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** Whether a key is an iOS purpose string key. */
const PURPOSE_KEY = /^NS\w+UsageDescription$/;

/**
 * The purpose strings `expo` carries after prebuild.
 *
 * @param expo - the `expo` block of an app config.
 * @returns Info.plist key to its (non-empty) string.
 * @example
 * purposeStringsOf({ plugins: [["expo-camera", { cameraPermission: "Scan codes", microphonePermission: false }]] });
 * // Map { "NSCameraUsageDescription" => "Scan codes" }
 */
export function purposeStringsOf(expo: Readonly<Record<string, unknown>>): Map<string, string> {
  const strings = new Map<string, string>();
  for (const [key, value] of Object.entries(fieldsOf(fieldsOf(expo["ios"])["infoPlist"])))
    if (PURPOSE_KEY.test(key) && typeof value === "string" && value.trim() !== "")
      strings.set(key, value);
  const plugins = Array.isArray(expo["plugins"]) ? (expo["plugins"] as unknown[]) : [];
  for (const plugin of plugins) {
    if (!Array.isArray(plugin) || typeof plugin[0] !== "string") continue;
    const options = PLUGIN_PURPOSE_OPTIONS[plugin[0]];
    if (options === undefined) continue;
    for (const [option, value] of Object.entries(fieldsOf(plugin[1]))) {
      const key = options[option];
      if (key === undefined) continue;
      if (value === false) strings.delete(key);
      else if (typeof value === "string" && value.trim() !== "") strings.set(key, value);
    }
  }
  return strings;
}
