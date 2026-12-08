/**
 * Stackra file contract:
 * Purpose: `DataDatabase`, one parsed database `data` block (`DATA_DATABASE_SCHEMA` with `DATA_DEFAULTS` applied) and
 *          `resource`, the root runway's resource key it was declared under (the `<RESOURCE>` of its secret names).
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616); ADR 0544 decision 6.
 */
import type { z } from "zod";

import type { DATA_DATABASE_SCHEMA } from "#core/constants/data-database-schema.constant";

/** One database, every default filled, with the resource key that declared it. */
export type DataDatabase = z.output<typeof DATA_DATABASE_SCHEMA> & {
  /** The root runway's resource key (`main-db`). */
  readonly resource: string;
};
