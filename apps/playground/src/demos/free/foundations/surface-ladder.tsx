/**
 * Stackra file contract:
 * Purpose: the "surface-ladder" demo of the web Foundations (STA-3748): one small page built on the surface ladder, in
 *          light and in dark side by side: the page ground, a surface with its one edge, hairlines between rows, and the
 *          hovered, chosen and pressed row tints, each tinted row saying its state in words.
 * Boundary: a demo with no props, @stackra/ui and the theme's ladder utilities only; the same file is the preview and the
 *           code shown. Each half sets its own `data-theme`, so the theme's light and dark ladders show together.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 2 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3748.
 */
import { useCatalogueText } from "@stackra/ui/react";
import { MESSAGES } from "#src/constants/messages.constant";
import { FOUNDATIONS_KEYS } from "#src/demos/free/foundations/foundations-keys.constant";

/** The demo's keys. */
const K = FOUNDATIONS_KEYS.foundations;

/** The rows of the list: a plain one, then each tint of the ladder with the word that names its state. */
const ROWS = [
  { tint: "", state: undefined },
  { tint: "bg-surface-row-hover", state: "hovered" },
  { tint: "bg-surface-row-selected", state: "chosen" },
  { tint: "bg-surface-row-pressed", state: "pressed" },
] as const;

/** Foundations: a page on the surface ladder, light and dark. */
export default function SurfaceLadder() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {(["light", "dark"] as const).map((scheme) => (
        <section
          key={scheme}
          data-theme={scheme}
          aria-label={`${t(K.ladder.label)}: ${t(K.scheme[scheme])}`}
          className="grid gap-2 rounded-[var(--radius-container)] bg-ground p-4 text-foreground"
        >
          <p className="text-xs font-medium text-muted">{t(K.scheme[scheme])}</p>
          <div className="overflow-hidden rounded-[var(--radius-container)] border border-surface-edge bg-surface">
            <p className="border-b border-surface-hairline px-3 py-2 text-xs font-medium text-muted">
              {t(K.ladder.column)}
            </p>
            <ul className="divide-y divide-surface-hairline">
              {ROWS.map(({ tint, state }) => (
                <li
                  key={state ?? "plain"}
                  className={`flex items-center justify-between gap-3 px-3 py-2 ${tint}`}
                >
                  <span className="grid">
                    <span className="text-sm text-surface-foreground">{t(K.ladder.row)}</span>
                    <span className="text-xs text-muted">{t(K.ladder.row_detail)}</span>
                  </span>
                  {state === undefined ? null : (
                    <span className="text-xs text-muted">{t(K.ladder[state])}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      ))}
    </div>
  );
}
