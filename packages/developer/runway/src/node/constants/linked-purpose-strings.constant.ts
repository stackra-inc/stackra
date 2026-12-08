/**
 * Stackra file contract:
 * Purpose: `LINKED_PURPOSE_STRINGS`, the iOS purpose strings (Info.plist `NS…UsageDescription` keys) each native module
 *          makes an app need, whether or not the app ever asks for the permission. Apple scans the binary at upload
 *          and refuses a build that links a protected API without its purpose string (ITMS-90683): Tanel's companion
 *          app was refused because `expo-file-system` links the photo library API although the app never asks for
 *          photos (STA-3692, tanel-hq/agentic #150). `checkPurposeStrings` reads this table.
 * Boundary: data only. A module absent here links no protected API that we know of; add a row when Apple refuses a
 *           build for one (the refusal names the key) or when a module's docs list a usage key. Keys are Apple's
 *           Info.plist names.
 * Runtime: node
 * Governing contract: ADR 0439 (one mobile template, capabilities removed at build time); STA-1577 (store readiness
 *                     checks); STA-3692.
 */

/** Native module (npm name) to the Info.plist purpose keys its iOS code makes the app declare. */
export const LINKED_PURPOSE_STRINGS: Readonly<Record<string, readonly string[]>> = {
  // Still pictures and video with sound.
  "expo-camera": ["NSCameraUsageDescription", "NSMicrophoneUsageDescription"],
  // Reads `ph://` assets through the Photos framework (the ITMS-90683 refusal behind STA-3692).
  "expo-file-system": ["NSPhotoLibraryUsageDescription"],
  // Picks from the library, or takes a picture or a video with sound.
  "expo-image-picker": [
    "NSPhotoLibraryUsageDescription",
    "NSCameraUsageDescription",
    "NSMicrophoneUsageDescription",
  ],
  // Reads the library and saves to it.
  "expo-media-library": ["NSPhotoLibraryUsageDescription", "NSPhotoLibraryAddUsageDescription"],
  // Face ID unlock.
  "expo-local-authentication": ["NSFaceIDUsageDescription"],
  // Location while the app is in use (background location needs its own key when an app asks for it).
  "expo-location": ["NSLocationWhenInUseUsageDescription"],
  // The App Tracking Transparency prompt.
  "expo-tracking-transparency": ["NSUserTrackingUsageDescription"],
  "expo-contacts": ["NSContactsUsageDescription"],
  "expo-calendar": ["NSCalendarsUsageDescription", "NSRemindersUsageDescription"],
  "expo-audio": ["NSMicrophoneUsageDescription"],
  "expo-av": ["NSMicrophoneUsageDescription"],
  "expo-sensors": ["NSMotionUsageDescription"],
  "expo-speech-recognition": [
    "NSSpeechRecognitionUsageDescription",
    "NSMicrophoneUsageDescription",
  ],
};
