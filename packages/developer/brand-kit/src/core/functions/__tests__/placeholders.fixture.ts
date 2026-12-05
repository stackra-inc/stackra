/**
 * Stackra file contract:
 * Purpose: `PLACEHOLDERS`, a test fixture: the absolute path of this package's shipped `placeholders/` folder (the
 *          approved Stackra marks a created app keeps in `assets/brand/` until it replaces them).
 * Boundary: test support only; never imported by package code.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (as amended: the app asset kit, decision D4).
 */
import { fileURLToPath } from "node:url";

/** The package's shipped placeholders. */
export const PLACEHOLDERS = fileURLToPath(new URL("../../../../placeholders", import.meta.url));
