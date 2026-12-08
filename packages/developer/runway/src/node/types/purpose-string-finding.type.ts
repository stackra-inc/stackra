/**
 * Stackra file contract:
 * Purpose: `PurposeStringFinding`, one iOS purpose string an app needs and lacks: the Info.plist key, the native module
 *          that links the protected API, and the locale it is missing in (none when the base string itself is
 *          missing). `checkPurposeStrings` returns them; the mobile job refuses a build with any.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3692.
 */

/** One missing purpose string. */
export type PurposeStringFinding = {
  /** The Info.plist key, `NSPhotoLibraryUsageDescription`. */
  readonly key: string;
  /** The native module (npm name) that links the API the key covers, `expo-file-system`. */
  readonly module: string;
  /** The locale whose translation lacks the key, `ar`; absent when the base (English) string is missing. */
  readonly locale?: string;
  /** One sentence that names the key, the module and the fix. */
  readonly message: string;
};
