-- Stackra file contract:
-- Purpose: the nineteenth D1 migration of the registry: the Figentra Registry home (STA-3774 part 2). Each scope row
--          gains `display`, the namespace's branding and browser settings as one JSON value, so the home page at
--          npm.figentra.com lists every public namespace from data and `/@<scope>` shows that product's own page.
--          Seeds the display of `@stackra` and `@stackra-pro`, and adds `@tanel` as a public (`open`) namespace
--          with no items and no trusted publisher yet (owner and Tanel CTO, 2026-12-08).
-- Boundary: one column and seed rows. `display` is read only by the browser (src/browse/scope-brand-of.ts), never
--           by the read rule, the publish checks or the npm routes; a missing or unreadable value falls back to the
--           scope name, so a bad entry can never break an install. A new namespace is one INSERT with its
--           `display`; changing a namespace's branding is one UPDATE. Applied by CI with
--           `wrangler d1 migrations apply`; never edited once applied.
-- Runtime: Cloudflare D1 (SQLite)
-- Governing contract: ADR 0453 (decisions 10 and 12); ADR 0527 (namespaces as data); STA-3774.
--
-- The `display` JSON (every key optional; README.md "Namespaces" is the reference):
--   title        text, or {"en": …, "ar": …}; the namespace's name (default: the scope)
--   description  text, or {"en": …, "ar": …}; one line on its card and page
--   logo         {"asset": <key of SCOPE_LOGO_ASSETS>} or {"svg": "<svg …>"} (inline, no external reference, no
--                script), plus {"text": …} as the fallback when neither is usable
--   colors       {"accent", "ink", "paper"}: #hex or oklch(); accent marks the card and tabs, ink and paper colour
--                the namespace's header panel
--   links        {"docs", "github", "gallery"}: https URLs
--   owner        the owner team's name
--   hosts        hosts whose `/` opens this namespace's page (each must also be in REGISTRY_ALIAS_HOSTS)
--   order        the namespace's place on the home page (lower first; then by scope)
--   kinds        {"<kind>": {"label", "install", "use": {"url", "label"}}}: the kinds the page always shows as
--                tabs (even with no item yet), a tab label, an install command template ({name}, {bare},
--                {short}) and a "use" link template ({name}) shown instead of the install command

ALTER TABLE scopes ADD COLUMN display TEXT;

UPDATE scopes SET display = '{"title":"Stackra","description":{"en":"The TypeScript framework and design system for building Figentra products.","ar":"إطار عمل TypeScript ونظام تصميم موحّد لبناء منتجات Figentra باتّساق."},"logo":{"asset":"stackra-wordmark"},"colors":{"accent":"oklch(0.546 0.03 252)"},"links":{"docs":"https://docs.stackra.figentra.com","github":"https://github.com/stackra-inc/stackra"},"owner":"Stackra","hosts":["npm.stackra.figentra.com"],"order":10}' WHERE scope = '@stackra';

UPDATE scopes SET display = '{"title":"Stackra Pro","description":{"en":"Stackra''s paid studios and advanced drivers, read with a licence token.","ar":"استوديوهات Stackra المدفوعة وبرامج التشغيل المتقدّمة، متاحة برمز ترخيص."},"logo":{"asset":"stackra-wordmark"},"colors":{"accent":"oklch(0.47 0.095 75)"},"links":{"docs":"https://docs.stackra.figentra.com/licensing"},"owner":"Stackra","order":20}' WHERE scope = '@stackra-pro';

-- Tanel: public, open-source licence rule like the other public scopes (a later migration may change it before the
-- first publish); its trusted publisher is added with the first release workflow that publishes to it. The logo is the
-- approved Shared-stem wordmark (brands/tanel/logo/tanel-wordmark.positive.en.svg) with its fill set to currentColor.
INSERT INTO scopes (scope, read_rule, licence_rule, commercial_licence, created_at, display) VALUES
  ('@tanel', 'open', 'open-source', 'SEE LICENSE IN LICENSE', '2026-12-08T00:00:00.000Z', '{"title":"Tanel","description":{"en":"The Tanel CLI and SDK, its MCP server, teammate skill packs and templates.","ar":"أداة سطر الأوامر وحزمة التطوير لـ Tanel، وخادم MCP، وحزم مهارات الزملاء والقوالب."},"logo":{"svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 2093.43 722.00\" role=\"img\" aria-label=\"Tanel\"><title>Tanel</title><path fill=\"currentColor\" d=\"M593.6 722Q644.32 722 684.54 706.94Q724.76 691.88 750.88 664.6Q754.5 660.82 757.79 656.88L757.79 710L890.56 710L890.56 394.44Q893.49 337.85 919.35 306.24Q948.51 270.6 998.95 270.6Q1032.79 270.6 1052.73 286.78Q1072.67 302.96 1081.09 333.82Q1089.51 364.68 1089.51 409.28L1089.51 710L1221.91 710L1221.91 366.36Q1221.91 305.96 1200.87 260.46Q1179.83 214.96 1139.45 189.28Q1099.07 163.6 1040.27 163.6Q997.07 163.6 960.69 179.48Q924.31 195.36 899.53 229.82Q888.36 245.35 880.55 265.39L877.65 181L877.65 163.6L657.98 163.6L657.68 163.6Q557.12 163.6 494.56 209.22Q432 254.84 416.56 339.96L550.88 346.52Q559.8 306.68 585.86 285.7Q611.92 264.72 657.68 264.72Q707.04 264.72 732.6 292.88Q755.07 317.64 757.79 363.92L757.79 377.11L581.6 411.6Q494.16 428.92 450.86 467.7Q407.56 506.48 407.56 576.24Q407.56 645.12 458.92 683.56Q510.28 722 593.6 722ZM1553.15 722Q1646.39 722 1711.71 676.94Q1777.03 631.88 1798.47 553.84L1663.59 545.52Q1652.35 580.24 1624.57 598.8Q1596.79 617.36 1554.91 617.36Q1498.67 617.36 1464.77 582.94Q1430.87 548.52 1427.19 479.36L1806.03 479.36L1806.03 450.4Q1806.03 360.52 1774.55 296.32Q1743.07 232.12 1685.45 197.86Q1627.83 163.6 1550.91 163.6Q1471.75 163.6 1413.19 198.54Q1354.63 233.48 1322.27 295.92Q1289.91 358.36 1289.91 442.8Q1289.91 527.24 1322.27 590.18Q1354.63 653.12 1413.75 687.56Q1472.87 722 1553.15 722ZM240.12 710L357.56 710L357.56 608.28L282.44 608.28Q249 608.28 232.78 594.06Q216.56 579.84 216.56 542.08L216.56 277.32L357.56 277.32L357.56 175.6L216.56 175.6L216.56 50.28L84.16 50.28L84.16 175.6L0 175.6L0 277.32L84.16 277.32L84.16 555.52Q84.16 635.64 121.96 672.82Q159.76 710 240.12 710ZM2012.43 710L2093.43 710L2093.43 608.28L2054.91 608.28Q2035.39 608.28 2024.91 598.46Q2014.43 588.64 2014.43 567.36L2014.43 0L1882.03 0L1882.03 580.96Q1882.03 648.8 1917.19 679.4Q1952.35 710 2012.43 710ZM621.84 626.88Q584.64 626.88 564.52 610.34Q544.4 593.8 544.4 563.84Q544.4 536.12 563.14 518.7Q581.88 501.28 623.12 493.04L757.79 465.52L757.79 506.3Q755.65 539.1 741.24 564.46Q724.32 594.24 693.86 610.56Q663.4 626.88 621.84 626.88ZM1427.19 392.16Q1434.67 331.36 1467.57 298.92Q1500.47 266.48 1550.91 266.48Q1601.11 266.48 1633.23 297.42Q1665.35 328.36 1669.15 392.16Z\"/></svg>","text":"Tanel"},"colors":{"accent":"#FF5F1F","ink":"#0A0A0A","paper":"#FFFFFF"},"owner":"Tanel","order":30,"kinds":{"package":{},"template":{},"agent":{"label":{"en":"Teammates","ar":"الزملاء"}},"skill":{},"mcp":{}}}');
