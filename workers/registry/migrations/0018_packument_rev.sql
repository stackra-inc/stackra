-- Stackra file contract:
-- Purpose: the eighteenth D1 migration of the Stackra registry: `packages.rev`, the package's revision, and the
--          triggers that bump it on every row change a packument shows (a version written, a deprecation changed, a
--          dist-tag set, moved or removed). The KV packument key carries it (`packument:<form>:<name>:<rev>`), so a
--          reader never meets a cached packument older than D1 (STA-2154). Before, a write deleted the KV keys, but KV
--          is eventually consistent: other locations served the old body for about a minute and a racing miss could
--          store it again, so the first install of a new version failed with ERR_PNPM_NO_MATCHING_VERSION.
-- Boundary: one column (0 for the existing rows) and five triggers. The triggers run in the writing statement's
--           transaction, so the revision commits with the change whatever code writes it, a Worker version still
--           rolling out included. Applied by CI with `wrangler d1 migrations apply`; never edited once applied.
-- Runtime: Cloudflare D1 (SQLite)
-- Governing contract: ADR 0453 (decisions 3, 7 and 8).

ALTER TABLE packages ADD COLUMN rev INTEGER NOT NULL DEFAULT 0;

CREATE TRIGGER packages_rev_version_insert AFTER INSERT ON versions
BEGIN
  UPDATE packages SET rev = rev + 1 WHERE name = NEW.name;
END;

-- Versions are immutable but for `deprecated` (decision 7).
CREATE TRIGGER packages_rev_version_deprecate AFTER UPDATE OF deprecated ON versions
WHEN OLD.deprecated IS NOT NEW.deprecated
BEGIN
  UPDATE packages SET rev = rev + 1 WHERE name = NEW.name;
END;

CREATE TRIGGER packages_rev_tag_insert AFTER INSERT ON dist_tags
BEGIN
  UPDATE packages SET rev = rev + 1 WHERE name = NEW.name;
END;

-- `INSERT … ON CONFLICT DO UPDATE` (a tag moved) fires this one.
CREATE TRIGGER packages_rev_tag_update AFTER UPDATE ON dist_tags
BEGIN
  UPDATE packages SET rev = rev + 1 WHERE name = NEW.name;
END;

CREATE TRIGGER packages_rev_tag_delete AFTER DELETE ON dist_tags
BEGIN
  UPDATE packages SET rev = rev + 1 WHERE name = OLD.name;
END;
