/**
 * Stackra file contract:
 * Purpose: `CrossOriginResourcePolicy`, one value of `CspConfig.crossOriginResourcePolicy`.
 * Boundary: a type only, derived from `CROSS_ORIGIN_RESOURCE_POLICIES`, so the type and the schema never disagree.
 * Runtime: isomorphic
 * Governing contract: ADR 0237 (edge headers); STA-3979.
 */
import type { CROSS_ORIGIN_RESOURCE_POLICIES } from "#core/constants/cross-origin-resource-policies.constant";

/** One allowed `Cross-Origin-Resource-Policy` value. */
export type CrossOriginResourcePolicy = (typeof CROSS_ORIGIN_RESOURCE_POLICIES)[number];
