-- Stackra file contract:
-- Purpose: the twentieth D1 migration of the registry: the `@tanel` namespace settings the Tanel CTO confirmed for
--          the Figentra Registry (STA-3774 follow-up, owner approval of 2026-12-08). `@tanel` becomes a proprietary
--          scope (all rights reserved), and its `display` gains the gallery link, the "Use in Tanel" links for app
--          templates, workflow templates and teammates, a "Workflow templates" tab, and the confirmed ink and paper.
-- Boundary: two column values of one existing row; no schema change and no new scope. The read rule stays `open`
--           (anyone may install, no licence token), so installs and the npm routes do not change; only the licence
--           rule (what a publish must carry) and the browser's `display` change. Applied by CI with
--           `wrangler d1 migrations apply` when the owner approves the registry deploy; never edited once applied.
-- Runtime: Cloudflare D1 (SQLite)
-- Governing contract: ADR 0453 (decisions 3, 7, 10 and 12); ADR 0527 (namespaces as data); STA-3774.
--
-- Idempotent: the licence values are plain assignments, and `display` is changed with `json_patch` (RFC 7396 merge
-- patch), which sets only the keys named below and keeps every other key as 0019 seeded it, the approved Shared-stem
-- wordmark and the Teammates tab label included. Running it twice leaves the same row.

-- Licence: proprietary, all rights reserved. `commercial` is the registry's only licence rule for a scope that is not
-- open source; with the `open` read rule, a publish must name the licence `SEE LICENSE IN LICENSE`, ship a LICENSE file
-- (Tanel's all-rights-reserved text), and ship no `src/` and no source map (src/publish/check-publish.ts). The browser
-- labels an `open` scope with this rule "Proprietary", never "Open". Opening it later is the owner's call: a new
-- migration setting the rule back to `open-source`.
UPDATE scopes
SET licence_rule = 'commercial', commercial_licence = 'SEE LICENSE IN LICENSE'
WHERE scope = '@tanel';

-- Display:
--   colors   ink #070707, accent #FF5F1F, paper #FAFAFA (replacing 0019's #0A0A0A and #FFFFFF).
--   links    gallery: Tanel's gallery of member apps.
--   kinds    `template` (app templates) and `agent` (teammates) link to the gallery for now, until Tanel sends deep
--            links; `workflow` is a new "Workflow templates" tab whose "use" link opens a new workflow from the item.
--            A kind key is the item's singular `stackra.kind`, as `template` and `agent` are. The browser fills
--            `{short}` with the item's name without its scope and `workflow-` prefix, URL-encoded
--            (@tanel/workflow-invoice-chase opens ?template=invoice-chase); `{name}` and `{bare}` are the other
--            placeholders (src/browse/item-action.ts).
UPDATE scopes
SET display = json_patch(display, '{"colors":{"accent":"#FF5F1F","ink":"#070707","paper":"#FAFAFA"},"links":{"gallery":"https://app.tanel.figentra.com/gallery"},"kinds":{"template":{"use":{"url":"https://app.tanel.figentra.com/gallery","label":{"en":"Use in Tanel","ar":"استخدمه في Tanel"}}},"workflow":{"label":{"en":"Workflow templates","ar":"قوالب سير العمل"},"use":{"url":"https://app.tanel.figentra.com/workflows/new?template={short}","label":{"en":"Use in Tanel","ar":"استخدمه في Tanel"}}},"agent":{"use":{"url":"https://app.tanel.figentra.com/gallery","label":{"en":"Use in Tanel","ar":"استخدمه في Tanel"}}}}}')
WHERE scope = '@tanel' AND display IS NOT NULL;
