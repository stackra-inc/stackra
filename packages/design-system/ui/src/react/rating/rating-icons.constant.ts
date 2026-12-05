/**
 * Stackra file contract:
 * Purpose: `RATING_ICONS`, the drawing of the web Rating's default glyph: `star`, which the default icon set lacks.
 * Boundary: a registry the rating nests around its own glyphs only, so it never touches the app's or `UI_ICONS`; a
 *           caller's own `icon` still resolves through the app's registry (STA-3219).
 * Runtime: browser
 * Governing contract: ADR 0303 (decision 10); STA-3219.
 */
import { defineIconRegistry } from "@stackra/icons";
import { Star } from "@stackra/icons/react/lucide-icons";

/** The icon the web Rating draws by default. */
export const RATING_ICONS = defineIconRegistry({ star: Star });
