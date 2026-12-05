/**
 * Stackra file contract:
 * Purpose: `PageContextV1`, a version 1 page context as a client sends it: `v: 1`, the `locale`, the app, the route
 *          and its params, and the optional record, selection, filters, view and modal.
 * Boundary: a type only, inferred from `PAGE_CONTEXT_V1_SCHEMA`: the copy of `PageContext` in the contracts entry, so
 *           a client never imports the core entry (ADR 0538 decision 17). The core `PageContext` class keeps the
 *           `Schema` and `resolvePageContext`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 17); ADR 0490 (decision 5).
 */
import type { z } from "zod";

import type { PAGE_CONTEXT_V1_SCHEMA } from "#contracts/page-context/page-context-v1-schema.constant";

/** A version 1 page context. */
export type PageContextV1 = z.infer<typeof PAGE_CONTEXT_V1_SCHEMA>;
