/**
 * Stackra file contract:
 * Purpose: `useHaptics`, the earlier name of `useHaptic()`, kept while the apps still call it.
 * Boundary: an alias only.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3).
 */
import { useHaptic } from "#native/haptics/use-haptic";

/**
 * The earlier name of `useHaptic()`.
 *
 * @deprecated Since 0.1.0. Use `useHaptic()`; the apps move to it before the alias goes. Removed in 0.38.0.
 */
export const useHaptics = useHaptic;
