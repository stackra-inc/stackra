/**
 * Stackra file contract:
 * Purpose: `BOUNDED_SHAPE_KINDS`, the shape kinds whose string fields get `DEFAULT_STRING_MAX_LENGTH` when they state no
 *          `@Str({ max })` (STA-3979, F10 of the 2026-12-09 security audit).
 * Boundary: codes only. They are the kinds that carry a request or a command from outside: `schema` (call input, form,
 *           output), `command` and `change`. A config, a settings class, a model, an event and a store are deploy-time or
 *           persisted data, never an untrusted request, and keep exactly the rules they state. A `schema` shape that a config
 *           names as its `Config({ schema })` is deploy-time data too (a PEM chain, a service account key): `emitSchemas`
 *           leaves it out.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: the shape compiler); ADR 0305 (rule 1); STA-3979.
 */

/** The shape kinds whose string fields are bounded by default. */
export const BOUNDED_SHAPE_KINDS: ReadonlySet<string> = new Set(["schema", "command", "change"]);
