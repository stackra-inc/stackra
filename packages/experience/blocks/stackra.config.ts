/**
 * Stackra file contract:
 * Purpose: the member definition of @stackra/blocks: static data that gen reads from the syntax tree without running
 *          it. The member key (`blocks`) is derived from the folder name; there is no key option.
 * Boundary: data only; no call other than `definePackage` and no environment read.
 * Runtime: node
 * Governing contract: ADR 0295 (decision 1); ADR 0294 (rule R12, amendment item 14); ADR 0538 (decision 32).
 */
import { definePackage } from "@stackra/contracts";

/** Read by `stackra gen` and `stackra validate`. A package states nothing gen can derive. */
export default definePackage({});
