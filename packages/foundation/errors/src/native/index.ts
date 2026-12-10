/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./native` entry of @stackra/errors, the React Native global error handlers (ADR 0232
 *          decision 5), until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. It imports nothing from `react-native`.
 * Runtime: react-native
 * Governing contract: ADR 0232 (decision 5; amendment of 2026-12-09); ADR 0294 (decision 15).
 */
export { installNativeErrorHandlers } from "#native/functions/install-native-error-handlers.function";
export type { NativeErrorGlobals } from "#native/types/native-error-globals.type";
