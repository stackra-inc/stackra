---
"@stackra/database": patch
---

`usePostgres()` now builds its default Postgres image natively on Apple Silicon (linux/arm64). The image starts from
the official `postgres:18-trixie` image and adds the PGDG PostGIS 3 and pgvector packages, because `postgis/postgis`
has no arm64 build and every `.int.test.ts` failed with "Failed to build image" on an arm64 Mac. The image tag is now
`stackra-postgres-test:18-trixie-postgis3-pgvector`, so the first run builds it again and an amd64 image built by
hand under the old tag is no longer used. You can delete that old image (STA-3475).
