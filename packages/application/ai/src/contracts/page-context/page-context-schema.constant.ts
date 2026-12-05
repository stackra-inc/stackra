/**
 * Stackra file contract:
 * Purpose: `PAGE_CONTEXT_SCHEMA`, the zod schema of `PageContext`: the app, the route, its params, and the optional
 *          record, selection, filters, view and modal, plus version 1's optional `v: 1` and `locale`.
 * Boundary: the stand-in for what gen writes for this package, registered by the core entry's `PageContext` class;
 *           it lives in the contracts entry so clients read it without the core entry (ADR 0538 decision 17). It
 *           holds public ids and declared keys, never a record's field values (ADR 0490 decision 5). `v` and `locale`
 *           are optional here, so a context of the shape before versioning still parses (an additive change); the
 *           wire requires them through `PAGE_CONTEXT_V1_SCHEMA`.
 * Runtime: isomorphic
 * Governing contract: ADR 0490 (decision 5); STA-1631; ADR 0538 (decision 17).
 */
import { z } from "zod";

import { ANY_PUBLIC_ID_SCHEMA } from "#contracts/page-context/any-public-id-schema.constant";
import { PAGE_CONTEXT_MODAL_SCHEMA } from "#contracts/page-context/page-context-modal-schema.constant";
import { PAGE_CONTEXT_SELECTION_SCHEMA } from "#contracts/page-context/page-context-selection-schema.constant";
import { PAGE_FILTER_VALUES_SCHEMA } from "#contracts/page-context/page-filter-values-schema.constant";

/** The shipped `PageContext$`. */
export const PAGE_CONTEXT_SCHEMA = z.object({
  v: z.literal(1).exactOptional(),
  locale: z
    .string()
    .max(35)
    .regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/)
    .exactOptional(),
  app: z.string().min(1).max(64),
  route: z.string().min(1).max(200),
  params: z.record(z.string().min(1).max(100), z.string().max(200)),
  record: ANY_PUBLIC_ID_SCHEMA.exactOptional(),
  selection: PAGE_CONTEXT_SELECTION_SCHEMA.exactOptional(),
  filters: PAGE_FILTER_VALUES_SCHEMA.exactOptional(),
  view: z.string().min(1).max(100).exactOptional(),
  modal: PAGE_CONTEXT_MODAL_SCHEMA.exactOptional(),
});
