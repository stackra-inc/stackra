/**
 * Stackra file contract:
 * Purpose: `POSTGRES_TEST_IMAGE`, the integration-tier Postgres image: the image tag `usePostgres()` runs by default and
 *          the Dockerfile it is built from, so every approved extension (ADR 0160, PostGIS by ADR 0314) can be created
 *          in an `.int` test, as production allows.
 * Boundary: internal to `./testing`; data only, built by `buildPostgresTestImage`. The base is the official Postgres
 *           image of the current major on Debian trixie, published for linux/amd64 and linux/arm64 (among others), so
 *           the build is native on an Apple Silicon Mac as on a CI runner (STA-3475: `postgis/postgis` has no arm64
 *           manifest). PostGIS 3 and pgvector come from the PGDG apt repository that image already configures, for
 *           both architectures; ltree, pg_trgm, citext, pgcrypto, pg_stat_statements and btree_gist ship with
 *           Postgres itself. The tag names the versions and the base, so a change of base gives a new tag and never
 *           reuses a stale local build (an amd64 build made by hand under the old tag included).
 *           `.github/workflows/postgres-test-image.yml` builds it on both architectures when it changes.
 * Runtime: node
 * Governing contract: ADR 0160 (decision 2: the approved extensions); ADR 0314 (decision 1: PostGIS); ADR 0182 (the
 *                     integration tier); ADR 0269 (decision 3); gap db19 (stackra-284); STA-3475 (arm64).
 */

/** The Postgres image of the integration tier. */
export const POSTGRES_TEST_IMAGE: {
  /** The local tag the image is built under. */
  readonly tag: string;
  /** The Dockerfile it is built from. */
  readonly dockerfile: string;
} = Object.freeze({
  tag: "stackra-postgres-test:18-trixie-postgis3-pgvector",
  dockerfile: [
    "FROM postgres:18-trixie",
    "RUN apt-get update \\",
    " && apt-get install -y --no-install-recommends \\",
    "      postgresql-18-postgis-3 postgresql-18-pgvector \\",
    " && rm -rf /var/lib/apt/lists/*",
    "",
  ].join("\n"),
});
