/**
 * Stackra file contract:
 * Purpose: `ENCORE_PATH_PREFIX`, the shape of an adopted root of derived endpoint paths (`defineService({ encore:
 *          { paths: { prefix } } })`): one or more lowercase kebab segments, each after a `/`, with no trailing `/`
 *          (`/commerce`, `/front-desk/members`).
 * Boundary: a constant only; read by `encoreResourcesOf`, which refuses another shape as `runtime_name_invalid`.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 21: the endpoint convention); STA-2933.
 */

/** An adopted path root. */
export const ENCORE_PATH_PREFIX = /^(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)+$/;
