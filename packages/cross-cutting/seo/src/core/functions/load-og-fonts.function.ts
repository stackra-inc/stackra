/**
 * Stackra file contract:
 * Purpose: `loadOgFonts`, the card's font faces as the layout engine takes them (`name`, `data`, `weight`, `style`),
 *          each file fetched once per isolate and kept for the next card.
 * Boundary: internal. Each fetch goes through `outboundFetch` and waits at most the `timeout` it is given (the caller
 *           passes `SeoConfig.og.fontTimeout`, five seconds by default); a hung host ends as `request_timed_out`, an
 *           error status as `upstream_failed` (a 5xx or 429, retryable) or `upstream_refused` (another 4xx), through
 *           `requireOk`; a font is a `GET`, so the transport repeats a transient failure once. A failed fetch throws
 *           and is forgotten, so the next card tries again instead of caching the failure.
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decision 7); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import type { Duration } from "@stackra/contracts";
import { outboundFetch, requireOk } from "@stackra/transport";

import { OG_FONT_TIMEOUT } from "#core/constants/og-font-timeout.constant";
import { OG_FONTS } from "#core/constants/og-fonts.constant";

/** Font bytes by URL, for the life of the isolate. */
const CACHE = new Map<string, Promise<ArrayBuffer>>();

/** The bytes at `url`, fetched once, waiting at most `timeout` for the host's response. */
function fontBytes(url: string, timeout: Duration): Promise<ArrayBuffer> {
  let bytes = CACHE.get(url);
  if (bytes === undefined) {
    bytes = outboundFetch(url, { name: "seo.og_font", timeout })
      .then(requireOk)
      .then((response) => response.arrayBuffer());
    bytes.catch(() => CACHE.delete(url));
    CACHE.set(url, bytes);
  }
  return bytes;
}

/**
 * Every card face with its bytes.
 *
 * @param timeout - how long one font fetch waits for the host's response (`SeoConfig.og.fontTimeout`); five seconds
 *                  when left out.
 * @throws RequestTimedOutError when a font host does not answer within `timeout`.
 * @throws UpstreamUnreachableError when a font host cannot be reached.
 * @throws UpstreamFailedError when a font host answers a 5xx or 429, `UpstreamRefusedError` for another error status.
 */
export async function loadOgFonts(
  timeout: Duration = OG_FONT_TIMEOUT,
): Promise<{ name: string; data: ArrayBuffer; weight: 400 | 700; style: "normal" }[]> {
  return Promise.all(
    OG_FONTS.map(async (face) => ({
      name: face.name,
      data: await fontBytes(face.url, timeout),
      weight: face.weight,
      style: "normal" as const,
    })),
  );
}
