-- Stackra file contract:
-- Purpose: the twenty-second D1 migration of the registry (STA-3976 F3, the 9 December security audit): a trusted
--          publisher names the package names it may publish, not only its scope. Until now a publisher row matched per
--          scope (ADR 0453 decision 6), so any repository trusted for `@figentra` (eleven of them) or `@stackra` (the
--          template, 0018) could publish any name in that scope, including another product's package.
-- Boundary: one new column, `names`, and its values for every row the earlier migrations seeded. No row is added or
--           removed, and the identity match (repository, ids, workflow, ref, environment) is unchanged. Applied by CI
--           with `wrangler d1 migrations apply`; never edited once applied: a later change is a new numbered file.
-- Runtime: Cloudflare D1 (SQLite)
-- Governing contract: ADR 0453 (decision 6, as amended 2026-12-09); STA-3976.
--
-- `names` is a JSON array of name patterns. A pattern is an exact package name (`@stackra/starter`) or a prefix that
-- ends in `*` (`@figentra/os-*`; `@stackra/*` is the whole scope). src/oidc/publisher-covers.ts reads it and fails
-- closed: a missing, empty or malformed list covers no name. A new row gets `[]` by default, so a publisher added
-- without naming its packages can publish nothing until its names are written.

ALTER TABLE publishers ADD COLUMN names TEXT NOT NULL DEFAULT '[]';

-- The repositories that own their scope keep it whole: core owns `@stackra`, stackra-pro owns `@stackra-pro`.
UPDATE publishers SET names = '["@stackra/*"]' WHERE scope = '@stackra' AND repository_id = '1425140001';
UPDATE publishers SET names = '["@stackra-pro/*"]' WHERE scope = '@stackra-pro' AND repository_id = '1435812554';

-- The template publishes only the starter (Stackra ADR 0515 decision 3); its service contracts go to `@figentra`
-- through a product's own publisher row, never through this one.
UPDATE publishers SET names = '["@stackra/starter"]' WHERE scope = '@stackra' AND repository_id = '1429126259';

-- `@figentra`: each product repository publishes only its own prefix, the convention each seed migration recorded.
UPDATE publishers SET names = '["@figentra/brand-*"]' WHERE scope = '@figentra' AND repository_id = '1435586184';
UPDATE publishers SET names = '["@figentra/commerce-*"]' WHERE scope = '@figentra' AND repository_id = '1432717046';
UPDATE publishers SET names = '["@figentra/os-*"]' WHERE scope = '@figentra' AND repository_id = '1427748269';
UPDATE publishers SET names = '["@figentra/pay-*"]' WHERE scope = '@figentra' AND repository_id = '1435861177';
UPDATE publishers SET names = '["@figentra/invoicing-*"]' WHERE scope = '@figentra' AND repository_id = '1440593616';
UPDATE publishers SET names = '["@figentra/billing-*"]' WHERE scope = '@figentra' AND repository_id = '1440593571';
UPDATE publishers SET names = '["@figentra/testbed"]' WHERE scope = '@figentra' AND repository_id = '1444563429';
UPDATE publishers SET names = '["@figentra/cli"]' WHERE scope = '@figentra' AND repository_id = '1435864013';
UPDATE publishers SET names = '["@figentra/notify-*"]' WHERE scope = '@figentra' AND repository_id = '1448273981';
UPDATE publishers SET names = '["@figentra/geo-*"]' WHERE scope = '@figentra' AND repository_id = '1448475761';
UPDATE publishers SET names = '["@figentra/ship-*"]' WHERE scope = '@figentra' AND repository_id = '1448475878';
UPDATE publishers SET names = '["@figentra/tamo-*"]' WHERE scope = '@figentra' AND repository_id = '1435861386';

-- `@figentra-oss`: Flow publishes Flow's names, Pay publishes the checkout widget and its SDK (0015).
UPDATE publishers SET names = '["@figentra-oss/flow","@figentra-oss/flow-*"]'
  WHERE scope = '@figentra-oss' AND repository_id = '1432855858';
UPDATE publishers SET names = '["@figentra-oss/pay-*"]' WHERE scope = '@figentra-oss' AND repository_id = '1435861177';
