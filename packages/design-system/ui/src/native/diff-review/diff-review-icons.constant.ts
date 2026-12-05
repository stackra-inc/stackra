/**
 * Stackra file contract:
 * Purpose: `DIFF_REVIEW_ICONS`, the drawings the native DiffReview needs that the default icon set lacks:
 *          `check-check` (keep all) and `arrow-right` (before to after).
 * Boundary: a registry the review nests around itself only, so it never touches the app's or `UI_ICONS` (STA-3219).
 * Runtime: react-native
 * Governing contract: ADR 0303 (decision 10); STA-3219.
 */
import { defineIconRegistry } from "@stackra/icons";
import { ArrowRight, CheckCheck } from "@stackra/icons/native/lucide-icons";

/** The icons the native DiffReview draws on its own. */
export const DIFF_REVIEW_ICONS = defineIconRegistry({
  "arrow-right": ArrowRight,
  "check-check": CheckCheck,
});
