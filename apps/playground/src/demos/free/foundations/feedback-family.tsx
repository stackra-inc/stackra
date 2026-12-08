/**
 * Stackra file contract:
 * Purpose: the "feedback-family" demo of the web Foundations (STA-3748): every status of the feedback family (neutral,
 *          success, warning, danger, AI and loading) as an inline Alert and as a StatusBadge with the status's icon, in
 *          light and in dark side by side; each status shows an icon and words, never colour alone.
 * Boundary: a demo with no props, @stackra/ui only; the same file is the preview and the code shown. Each half sets its
 *           own `data-theme`, so the theme's light and dark families show together.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 2 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3748.
 */
import { Alert, StatusBadge, useCatalogueText } from "@stackra/ui/react";
import { MESSAGES } from "#src/constants/messages.constant";
import { FOUNDATIONS_KEYS } from "#src/demos/free/foundations/foundations-keys.constant";

/** The demo's keys. */
const K = FOUNDATIONS_KEYS.foundations;

/** Each feedback status: the component tone and the demo's words for it. */
const STATUSES = [
  ["default", "neutral"],
  ["success", "success"],
  ["warning", "warning"],
  ["danger", "danger"],
  ["ai", "ai"],
  ["loading", "loading"],
] as const;

/** Foundations: every feedback status, light and dark. */
export default function FeedbackFamily() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {(["light", "dark"] as const).map((scheme) => (
        <section
          key={scheme}
          data-theme={scheme}
          aria-label={t(K.scheme[scheme])}
          className="grid gap-3 rounded-[var(--radius-container)] bg-ground p-4 text-foreground"
        >
          <p className="text-xs font-medium text-muted">{t(K.scheme[scheme])}</p>
          {STATUSES.map(([tone, status]) => (
            <Alert key={tone} tone={tone} title={t(K.family[status])} />
          ))}
          <div className="flex flex-wrap gap-2">
            {STATUSES.map(([tone, status]) => (
              <StatusBadge key={tone} tone={tone} indicator="icon">
                {t(K.badges[status])}
              </StatusBadge>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
