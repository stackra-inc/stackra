/**
 * Stackra file contract:
 * Purpose: `isSkiaLoaded()`, whether the app installed `@shopify/react-native-skia`, so a chart can skip its figure
 *          (and the Skia calls that build it) where the optional peer is absent, keeping its accessible name and value
 *          (STA-3589).
 * Boundary: asks `loadSkia()`, which requires the peer once and caches what it found; never throws. Read at render
 *           time, not at module load, so a test that mocks `loadSkia` sees its own answer. The answer never changes
 *           for the life of the app, so a component may branch on it around hooks.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (one declaration per file); STA-1791 (lazy optional peers);
 *          STA-3589.
 */
import { loadSkia } from "#native/skia/load-skia.function";
import { SKIA_MISSING } from "#native/skia/skia-missing.constant";

/** True when `@shopify/react-native-skia` is installed, false when `loadSkia()` returns the inert stand-in. */
export function isSkiaLoaded(): boolean {
  return (loadSkia() as unknown) !== SKIA_MISSING;
}
