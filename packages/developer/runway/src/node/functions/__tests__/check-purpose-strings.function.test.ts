/**
 * Stackra file contract:
 * Purpose: unit tests of `checkPurposeStrings` and `purposeStringsOf` (STA-3692): the `expo-file-system` and photo
 *          library case Apple refused Tanel's build for (ITMS-90683) is reported with the key and the module; a string
 *          from `ios.infoPlist` or from a config plugin's option counts, and a plugin option set to `false` removes
 *          it; every locale file the config names must translate each needed key (top level or under `ios`); a key
 *          two modules need is reported once; a module that links no protected API needs nothing; `linkedNativeModules`
 *          adds the modules a dependency brings (an app on `expo` alone still links `expo-file-system`) and leaves the
 *          excluded ones out, whoever brought them. The last test runs
 *          the check on this repository's own mobile app (apps/mobile: app.json, package.json and its locale files),
 *          so the template ships a purpose string, in English and Arabic, for every permission its modules link.
 * Boundary: test only; pure, but for the last test, which reads apps/mobile.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3692.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { checkPurposeStrings } from "#node/functions/check-purpose-strings.function";
import { linkedNativeModules } from "#node/functions/linked-native-modules.function";
import { purposeStringsOf } from "#node/functions/purpose-strings-of.function";

describe("purposeStringsOf", () => {
  it("reads ios.infoPlist, then the plugin options, and a false option removes the key", () => {
    const strings = purposeStringsOf({
      ios: {
        infoPlist: {
          NSMicrophoneUsageDescription: "Voice notes",
          NSContactsUsageDescription: "",
          CFBundleDevelopmentRegion: "en",
        },
      },
      plugins: [
        "expo-router",
        ["expo-camera", { cameraPermission: "Scan codes", microphonePermission: false }],
        ["expo-media-library", { photosPermission: "Only what you pick" }],
      ],
    });
    expect(Object.fromEntries(strings)).toEqual({
      NSCameraUsageDescription: "Scan codes",
      NSPhotoLibraryUsageDescription: "Only what you pick",
    });
  });
});

describe("checkPurposeStrings", () => {
  it("names the photo library key expo-file-system links when the app has none (ITMS-90683)", () => {
    const findings = checkPurposeStrings({ modules: ["expo-file-system"], expo: {}, locales: {} });
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      key: "NSPhotoLibraryUsageDescription",
      module: "expo-file-system",
    });
    expect(findings[0]?.locale).toBeUndefined();
    expect(findings[0]?.message).toContain("expo-file-system");
    expect(findings[0]?.message).toContain("NSPhotoLibraryUsageDescription");
  });

  it("asks every locale file for each needed key, at its top level or under ios", () => {
    const expo = {
      ios: { infoPlist: { NSPhotoLibraryUsageDescription: "Only the picture you pick." } },
    };
    expect(
      checkPurposeStrings({
        modules: ["expo-file-system"],
        expo,
        locales: { ar: { ios: { NSPhotoLibraryUsageDescription: "الصورة التي تختارها فقط." } } },
      }),
    ).toEqual([]);
    const findings = checkPurposeStrings({
      modules: ["expo-file-system"],
      expo,
      locales: { ar: { CFBundleDisplayName: "ستاكرا" } },
    });
    expect(findings.map(({ key, locale }) => [key, locale])).toEqual([
      ["NSPhotoLibraryUsageDescription", "ar"],
    ]);
  });

  it("reports a key two modules need once, and needs nothing for a module that links no protected API", () => {
    const findings = checkPurposeStrings({
      modules: ["expo-media-library", "expo-file-system", "expo-haptics"],
      expo: {},
      locales: {},
    });
    expect(findings.map(({ key, module }) => [key, module])).toEqual([
      ["NSPhotoLibraryUsageDescription", "expo-file-system"],
      ["NSPhotoLibraryAddUsageDescription", "expo-media-library"],
    ]);
  });

  it("names expo-file-system's photo library key for an app that depends on expo alone (the module expo brings)", () => {
    // The Tanel case: the app never names expo-file-system, but `expo` depends on it and autolinking links it.
    const findings = checkPurposeStrings({
      modules: linkedNativeModules(["expo", "expo-haptics"], []),
      expo: {},
      locales: {},
    });
    expect(findings.map(({ key, module }) => [key, module])).toEqual([
      ["NSPhotoLibraryUsageDescription", "expo-file-system"],
    ]);
  });

  it("finds every purpose string the Stackra mobile app's modules link, in English and Arabic", () => {
    const app = join(import.meta.dirname, "../../../../../../../apps/mobile");
    const read = (file: string) =>
      JSON.parse(readFileSync(join(app, file), "utf8")) as Record<string, unknown>;
    const expo = read("app.json")["expo"] as Record<string, unknown>;
    const locales = Object.fromEntries(
      Object.entries((expo["locales"] ?? {}) as Record<string, string>).map(([locale, file]) => [
        locale,
        read(file),
      ]),
    );
    expect(Object.keys(locales)).toContain("ar");
    const modules = linkedNativeModules(
      Object.keys((read("package.json")["dependencies"] ?? {}) as object),
      [],
    );
    expect(
      checkPurposeStrings({ modules, expo, locales }).map((finding) => finding.message),
    ).toEqual([]);
  });
});

describe("linkedNativeModules", () => {
  it("adds the modules a dependency brings, once, and leaves an excluded module out whoever brought it", () => {
    expect(linkedNativeModules(["expo", "expo-file-system", "expo-camera"], [])).toEqual([
      "expo",
      "expo-camera",
      "expo-file-system",
    ]);
    // Autolinking's exclude drops the module from the binary even when `expo` depends on it.
    expect(
      linkedNativeModules(["expo", "expo-camera"], ["expo-camera", "expo-file-system"]),
    ).toEqual(["expo"]);
  });
});
