/**
 * Stackra file contract:
 * Purpose: `GeneratorKind`, what a generator makes: a module folder, a model with its migration, an action or a query
 *          with its input and output shapes. Each kind is one `generate_<kind>` tool and one `stackra make <kind>`.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (real generators: module, action, query, model).
 */

/** The kind of a generator. */
export type GeneratorKind = "module" | "model" | "action" | "query";
