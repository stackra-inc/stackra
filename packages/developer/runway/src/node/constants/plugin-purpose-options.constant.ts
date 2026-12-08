/**
 * Stackra file contract:
 * Purpose: `PLUGIN_PURPOSE_OPTIONS`, which option of an Expo config plugin writes which Info.plist purpose key at
 *          prebuild (`["expo-camera", { cameraPermission: "…" }]` writes `NSCameraUsageDescription`), so
 *          `purposeStringsOf` reads the purpose strings an app's config will carry without running prebuild. An
 *          option set to `false` makes the plugin remove the key, so the key counts as missing.
 * Boundary: data only; the option names are the plugins' own (Expo SDK 57). A plugin absent here writes no purpose
 *           string, or its strings are set in `ios.infoPlist` directly.
 * Runtime: node
 * Governing contract: STA-3692.
 */

/** Config plugin name to its option name to the Info.plist key that option writes. */
export const PLUGIN_PURPOSE_OPTIONS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "expo-camera": {
    cameraPermission: "NSCameraUsageDescription",
    microphonePermission: "NSMicrophoneUsageDescription",
  },
  "expo-image-picker": {
    photosPermission: "NSPhotoLibraryUsageDescription",
    cameraPermission: "NSCameraUsageDescription",
    microphonePermission: "NSMicrophoneUsageDescription",
  },
  "expo-media-library": {
    photosPermission: "NSPhotoLibraryUsageDescription",
    savePhotosPermission: "NSPhotoLibraryAddUsageDescription",
  },
  "expo-local-authentication": { faceIDPermission: "NSFaceIDUsageDescription" },
  "expo-location": {
    locationWhenInUsePermission: "NSLocationWhenInUseUsageDescription",
    locationAlwaysAndWhenInUsePermission: "NSLocationAlwaysAndWhenInUseUsageDescription",
    locationAlwaysPermission: "NSLocationAlwaysUsageDescription",
    motionUsagePermission: "NSMotionUsageDescription",
  },
  "expo-tracking-transparency": { userTrackingPermission: "NSUserTrackingUsageDescription" },
  "expo-contacts": { contactsPermission: "NSContactsUsageDescription" },
  "expo-calendar": {
    calendarPermission: "NSCalendarsUsageDescription",
    remindersPermission: "NSRemindersUsageDescription",
  },
  "expo-audio": { microphonePermission: "NSMicrophoneUsageDescription" },
  "expo-av": { microphonePermission: "NSMicrophoneUsageDescription" },
  "expo-sensors": { motionPermission: "NSMotionUsageDescription" },
};
