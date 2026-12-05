/**
 * Stackra file contract:
 * Purpose: the "collapsed" demo of the web Breadcrumbs: a five-step trail in its overflow form (`collapse="always"`, so
 *          it shows at every width): the first step, a "show more" button whose menu holds the middle steps, and the
 *          current page; then the same trail as it is on a narrow screen by default (`collapse="narrow"`), and in
 *          Arabic, right to left (STA-3298).
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0313; ADR 0060 (right-to-left); STA-3298; WCAG 2.2 SC 1.4.10, 2.1.1 and 2.4.8.
 */
import { Breadcrumbs as UiBreadcrumbs, useCatalogueText } from "@stackra/ui/react";
import { useLocation } from "react-router";
import { MESSAGES } from "#src/constants/messages.constant";
import { BREADCRUMBS_KEYS } from "#src/demos/free/breadcrumbs/breadcrumbs-keys.constant";

/** The demo's keys. */
const K = BREADCRUMBS_KEYS.breadcrumbs;

/** The Breadcrumbs demo: collapsed. */
export default function Collapsed() {
  const t = useCatalogueText(MESSAGES.en);
  const { pathname, search } = useLocation();

  // A same-page anchor that keeps the scheme and language, which a bare `#id` would drop.
  const here = `${pathname}${search}#breadcrumbs-collapsed`;

  const trail = [
    { id: "home", label: t(K.home), href: here },
    { id: "settings", label: t(K.settings), href: here },
    { id: "team", label: t(K.team), href: here },
    { id: "roles", label: t(K.roles), href: here },
    { id: "editor", label: t(K.editor) },
  ];

  return (
    <div className="grid gap-6">
      {/* Always collapsed, so the overflow form shows on any screen. */}
      <UiBreadcrumbs label={t(K.collapsed_label)} collapse="always" items={trail} />
      {/* The default: the full trail on a wide screen, the overflow form under 640 px. */}
      <UiBreadcrumbs label={t(K.long_label)} items={trail} />
      <div lang="ar" dir="rtl">
        <UiBreadcrumbs
          label={t(K.arabic_label)}
          collapse="always"
          items={[
            { id: "home", label: t(K.arabic_home), href: here },
            { id: "orders", label: t(K.arabic_orders), href: here },
            { id: "order", label: t(K.arabic_order) },
          ]}
        />
      </div>
    </div>
  );
}
