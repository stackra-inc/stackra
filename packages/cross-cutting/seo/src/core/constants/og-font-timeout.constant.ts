/**
 * Stackra file contract:
 * Purpose: `OG_FONT_TIMEOUT`, how long one Open Graph font fetch waits for the font host's response when nothing
 *          configures it: five seconds, the wait the card's font fetch has always had.
 * Boundary: internal data. The configured value is `SeoConfig.og.fontTimeout`, whose shipped default this is, so the
 *           schema, the options class and `renderOgImage` (which a docs build calls with no config) agree. Five
 *           seconds, under the 10 of an ordinary outbound call, because a card is rendered while a crawler or a chat
 *           app waits for it, and the fonts are small files on a CDN.
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decision 7); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Duration } from "@stackra/contracts";

/** The default wait of one font fetch. */
export const OG_FONT_TIMEOUT: Duration = Duration.seconds(5);
