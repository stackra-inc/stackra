/**
 * Stackra file contract:
 * Purpose: the "visible" demo of the web Turnstile: how to opt back into Cloudflare's always-shown box with
 *          `appearance="always"`. The default is invisible (`interaction-only`, STA-3681): a box shows only when
 *          Cloudflare asks the visitor to act.
 * Boundary: a demo with no props, @stackra/ui only; the same file is the preview and the code shown. Uses Cloudflare's
 *           always-passing test key.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3681.
 */
import { Text, Turnstile, useCatalogueText } from "@stackra/ui/react";
import { MESSAGES } from "#src/constants/messages.constant";
import { TURNSTILE_KEYS } from "#src/demos/free/turnstile/turnstile-keys.constant";

/** The demo's keys. */
const K = TURNSTILE_KEYS.turnstile;

/** Cloudflare's public test site key that always passes; a real form uses the app's own key. */
const PASSING_TEST_KEY = "1x00000000000000000000AA";

/** Turnstile: Always visible. */
export default function Visible() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <div className="grid max-w-sm gap-3">
      <Turnstile siteKey={PASSING_TEST_KEY} appearance="always" />
      <Text type="small" tone="muted">
        {t(K.visible_key)}
      </Text>
    </div>
  );
}
