/**
 * Stackra file contract:
 * Purpose: `OpenLicence`, the SPDX ids of the open licences `stackra create` offers and writes a licence file for.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-2877 plan item A22 (a licence question at create time, lesson L30).
 */

/** An SPDX id `create` writes a licence file for. */
export type OpenLicence = "MIT" | "ISC";
