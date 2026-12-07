-- Stackra file contract:
-- Purpose: the eighteenth D1 migration of the Stackra registry: `stackra-inc/stackra-template` becomes a trusted
--          publisher of `@stackra`, so its release workflow can publish `@stackra/starter` (Stackra ADR 0515 decision
--          3: the starter is the template, published by the template repository). Without this row the template's
--          `starter` job gets 403 and `stackra create` cannot fetch the starter (2026-12-07, after 0.34.0).
-- Boundary: one seed row, no schema change. Publishers match per scope (ADR 0453 decision 6), so this row lets the
--           template's release workflow, on refs/heads/main in the `release` environment, publish any `@stackra/*`
--           name; its release.yml publishes only `@stackra/starter` and the services' contracts. Applied by CI with
--           `wrangler d1 migrations apply`; never edited once applied.
-- Runtime: Cloudflare D1 (SQLite)
-- Governing contract: ADR 0453 (decision 6); Stackra ADR 0515 (decision 3).

-- Repository and owner ids from the GitHub API on 2026-12-07 (stackra-inc = 277548342).
INSERT INTO publishers (scope, repository, repository_id, repository_owner_id, workflow, ref, environment) VALUES
  ('@stackra', 'stackra-inc/stackra-template', '1429126259', '277548342', '.github/workflows/release.yml', 'refs/heads/main', 'release');
