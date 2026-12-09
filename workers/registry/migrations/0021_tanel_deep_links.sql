-- Stackra file contract:
-- Purpose: the twenty-first D1 migration of the registry: the `@tanel` deep links the Tanel CTO confirmed live
--          (2026-12-09). An app template's "Use in Tanel" link opens the new-app page with that template chosen, and a
--          teammate's opens that teammate's page, replacing the gallery link 0020 used until those pages existed.
-- Boundary: one column value of one existing row (`display`); no schema change, no new scope, and no change to the
--           licence or read rule. The `workflow` kind's link (0020), every label and `links.gallery` stay as they are.
--           Applied by CI with `wrangler d1 migrations apply` when the owner approves the registry deploy; never
--           edited once applied.
-- Runtime: Cloudflare D1 (SQLite)
-- Governing contract: ADR 0453 (decisions 3, 7, 10 and 12); ADR 0527 (namespaces as data); STA-3826.
--
-- Idempotent: `display` is changed with `json_patch` (RFC 7396 merge patch), which sets only the keys named below and
-- keeps every other key as 0019 and 0020 left it, the labels included. Running it twice leaves the same row.

-- Display:
--   kinds.template.use.url   app templates open https://app.tanel.figentra.com/new?template={short}.
--   kinds.agent.use.url      teammates (the registry kind `agent`) open https://app.tanel.figentra.com/team/{short}.
--   The browser fills `{short}` with the item's name without its scope and `<kind>-` prefix, URL-encoded
--   (@tanel/template-crm opens ?template=crm; @tanel/agent-sara opens /team/sara) (src/browse/item-action.ts).
--   Only `url` is named under each `use`, so 0020's "Use in Tanel" label (English and Arabic) is kept; the "Teammates"
--   tab label 0019 seeded is the `agent` kind's `label`, a sibling of `use`, and is kept too.
UPDATE scopes
SET display = json_patch(display, '{"kinds":{"template":{"use":{"url":"https://app.tanel.figentra.com/new?template={short}"}},"agent":{"use":{"url":"https://app.tanel.figentra.com/team/{short}"}}}}')
WHERE scope = '@tanel' AND display IS NOT NULL;
