/**
 * Stackra file contract:
 * Purpose: `checkPurposeStrings({ modules, expo, locales })`, every iOS purpose string a mobile app needs and lacks,
 *          before the build goes to Apple. Each linked native module that `LINKED_PURPOSE_STRINGS` lists makes the app
 *          need its keys, whether or not the app ever asks for the permission: Apple scans the binary at upload and
 *          refuses it (ITMS-90683), as it refused Tanel's build for the photo library key `expo-file-system` links
 *          (STA-3692). A key needs a base string (`ios.infoPlist` or the plugin option that writes it, read by
 *          `purposeStringsOf`) and a translation in each locale file the config names (`expo.locales`), so an Arabic
 *          user never sees an English prompt.
 * Boundary: pure: the linked modules (the template's dependencies less the ones the capability flags leave out of
 *           autolinking), the `expo` config block and the parsed locale files in; findings out, in module then key
 *           order. A locale file may hold the keys at its top level or under `ios` (both shapes Expo reads). Android
 *           has no purpose strings: its permissions are kept or blocked by `capabilityConfig`.
 * Runtime: node
 * Governing contract: ADR 0439 (capabilities removed at build time); STA-1577 (store readiness checks); STA-3692.
 */
import { LINKED_PURPOSE_STRINGS } from "#node/constants/linked-purpose-strings.constant";
import { purposeStringsOf } from "#node/functions/purpose-strings-of.function";
import type { PurposeStringFinding } from "#node/types/purpose-string-finding.type";

/** An object's own fields, or an empty object for anything else. */
function fieldsOf(value: unknown): Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** Whether a locale file translates `key`, at its top level or under `ios`. */
function translates(file: Readonly<Record<string, unknown>>, key: string): boolean {
  const value = file[key] ?? fieldsOf(file["ios"])[key];
  return typeof value === "string" && value.trim() !== "";
}

/**
 * The purpose strings a mobile app lacks.
 *
 * @param input - the linked native modules, the `expo` config block and each locale file the config names, parsed.
 * @returns one finding per missing string; empty when the app can go to Apple.
 * @example
 * checkPurposeStrings({ modules: ["expo-file-system"], expo: {}, locales: {} });
 * // [{ key: "NSPhotoLibraryUsageDescription", module: "expo-file-system", message: "…" }]
 */
export function checkPurposeStrings(input: {
  readonly modules: readonly string[];
  readonly expo: Readonly<Record<string, unknown>>;
  readonly locales: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
}): PurposeStringFinding[] {
  const strings = purposeStringsOf(input.expo);
  const findings: PurposeStringFinding[] = [];
  const reported = new Set<string>();
  for (const module of [...new Set(input.modules)].toSorted()) {
    for (const key of LINKED_PURPOSE_STRINGS[module] ?? []) {
      // One finding per key and locale: the first module that links it is the one named.
      if (!strings.has(key)) {
        if (reported.has(key)) continue;
        reported.add(key);
        findings.push({
          key,
          module,
          message: `${module} links the API ${key} covers, and the app has no ${key}: add it to ios.infoPlist (or the ${module} config plugin's option) before the build goes to Apple (ITMS-90683)`,
        });
        continue;
      }
      for (const [locale, file] of Object.entries(input.locales)) {
        if (translates(file, key) || reported.has(`${key}@${locale}`)) continue;
        reported.add(`${key}@${locale}`);
        findings.push({
          key,
          module,
          locale,
          message: `${module} links the API ${key} covers, and the ${locale} locale file has no ${key}: translate it there so the ${locale} prompt is not in English`,
        });
      }
    }
  }
  return findings;
}
