/**
 * Stackra file contract:
 * Purpose: `isVictoryNativeLoaded()`, whether the app installed both `victory-native` and the Skia it draws on, so a
 *          Victory chart (the sparkline, the cartesian and pie figures) can skip its figure and its press-state hook
 *          where either optional peer is absent (STA-3589).
 * Boundary: asks `loadVictoryNative()` and `isSkiaLoaded()`, which require the peers once and cache what they found;
 *           never throws. Read at render time, so a test that mocks the loaders sees its own answer. The answer never
 *           changes for the life of the app.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (one declaration per file); STA-1791 (lazy optional peers);
 *          STA-3589.
 */
import { isSkiaLoaded } from "#native/skia/is-skia-loaded.function";
import { loadVictoryNative } from "#native/skia/load-victory-native.function";
import { SKIA_MISSING } from "#native/skia/skia-missing.constant";

/** True when `victory-native` and `@shopify/react-native-skia` are both installed. */
export function isVictoryNativeLoaded(): boolean {
  return (loadVictoryNative() as unknown) !== SKIA_MISSING && isSkiaLoaded();
}
