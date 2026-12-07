/**
 * Stackra file contract:
 * Purpose: unit tests of `POSTGRES_TEST_IMAGE`: the Dockerfile starts from the official multi-arch Postgres image of
 *          the current major (never `postgis/postgis`, which has no arm64 build, STA-3475) and adds the PostGIS and
 *          pgvector packages of the same major, and the tag names the major, the base and both extensions.
 * Boundary: test only; no Docker (the build itself is covered by `use-postgres.int.test.ts`).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0160; ADR 0314; gap db19 (stackra-284); STA-3475.
 */
import { describe, expect, it } from "@stackra/testing";

import { POSTGRES_TEST_IMAGE } from "#testing/constants/postgres-test-image.constant";

describe("POSTGRES_TEST_IMAGE", () => {
  it("builds on the multi-arch Postgres image and adds PostGIS and pgvector of its major", () => {
    const [from] = POSTGRES_TEST_IMAGE.dockerfile.split("\n");
    expect(from).toBe("FROM postgres:18-trixie");
    expect(POSTGRES_TEST_IMAGE.dockerfile).not.toContain("postgis/postgis");
    expect(POSTGRES_TEST_IMAGE.dockerfile).toContain("postgresql-18-postgis-3");
    expect(POSTGRES_TEST_IMAGE.dockerfile).toContain("postgresql-18-pgvector");
  });

  it("names Postgres, its base, PostGIS and pgvector in its tag", () => {
    expect(POSTGRES_TEST_IMAGE.tag).toMatch(/^stackra-postgres-test:18-trixie-postgis3-pgvector$/);
  });
});
