/**
 * Stackra file contract:
 * Purpose: `CompiledOrmFunctions`, what `compileOrmFunctions` answers: the source of an ES module whose default export
 *          is MikroORM's `compiledFunctions` option for a set of entities, how many functions it holds, and the
 *          MikroORM version that generated them.
 * Boundary: a type only. The source is code to write into a build (a Worker bundle), never to evaluate in a Worker.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 3: the Hyperdrive database).
 */

/** The pre-compiled entity functions of one set of entities. */
export interface CompiledOrmFunctions {
  /** An ES module (`export default { __version, "<key>": function (...) { ... }, ... }`). */
  readonly source: string;

  /** How many functions the module holds. */
  readonly count: number;

  /** The MikroORM version that generated them; MikroORM warns at boot when the running version differs. */
  readonly version: string;
}
