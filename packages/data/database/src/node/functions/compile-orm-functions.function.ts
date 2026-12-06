/**
 * Stackra file contract:
 * Purpose: `compileOrmFunctions(entities)`, MikroORM's per-entity functions (hydrators, comparators, snapshot
 *          generators, result mappers and primary-key getters) generated ahead of time, in Node, as the source of an ES
 *          module whose default export is MikroORM's `compiledFunctions` option. MikroORM builds those functions with
 *          `new Function` at runtime, which Cloudflare Workers forbid (`EvalError: Code generation from strings
 *          disallowed`); given `compiledFunctions`, MikroORM 7 looks each one up by its key instead and generates
 *          nothing. A Workers build writes this module into the bundle and hands its default export to
 *          `HyperdriveDatabaseDriver.connect({ compiledFunctions })`.
 * Boundary: build time only, never in a Worker. Mirrors MikroORM's own `mikro-orm compile` command
 *           (`CompileCommand.capture` in @mikro-orm/cli 7.2.5): while it runs it routes `Utils.createFunction` through
 *           a recorder that keeps each function's key, parameters and body and still builds the function, then puts
 *           the original back (in `finally`, synchronously, so nothing else runs in between). The configuration comes
 *           from `hyperdriveOrmShape`, the same function the Hyperdrive driver connects with, so each key and body is
 *           the one the Worker asks for. Connects nothing: the synchronous constructor opens no socket. A different
 *           entity set, entity order or MikroORM version needs a new compile; MikroORM warns at boot on a version
 *           mismatch, and the driver's boot names a missing function.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 3: the Hyperdrive database); ADR 0097 (decision 5.4: no runtime scan).
 */
import { ObjectHydrator, Utils } from "@mikro-orm/core";
import type { CompiledFunctions, EntitySchema } from "@mikro-orm/core";
import { MikroORM } from "@mikro-orm/postgresql";

import { REGISTERED_ENTITIES } from "#core/constants/registered-entities.constant";
import { hyperdriveOrmShape } from "#core/functions/hyperdrive-orm-shape.function";
import type { CompiledOrmFunctions } from "#node/types/compiled-orm-functions.type";

/** One generated function as MikroORM built it: its lookup key, the names of its context values, and its body. */
interface CapturedFunction {
  readonly key: string;
  readonly parameters: readonly string[];
  readonly code: string;
}

/**
 * A connection string with no host to reach and no credential: the synchronous constructor reads only the platform
 * from it, and never connects.
 */
const COMPILE_URL = "postgresql://localhost/stackra";

/**
 * The pre-compiled functions of `entities` (the registered ones when absent), as an ES module's source.
 *
 * @throws Error when MikroORM builds a function it gives no key, which no pre-compiled set could stand in for.
 * @example
 * const { source } = compileOrmFunctions([NoteSchema]);
 * writeFileSync(".stackra/gen/orm-functions.worker.mjs", source);
 * // in the Worker: HyperdriveDatabaseDriver.connect({ binding, entities: [NoteSchema], compiledFunctions });
 */
export function compileOrmFunctions(
  entities: Iterable<EntitySchema> = REGISTERED_ENTITIES,
): CompiledOrmFunctions {
  const captured = new Map<string, CapturedFunction>();
  const original = Utils.createFunction;
  Utils.createFunction = (
    context: Map<string, unknown>,
    code: string,
    _compiled?: CompiledFunctions,
    key?: string,
  ): unknown => {
    if (key === undefined)
      throw new Error(
        `MikroORM ${Utils.getORMVersion()} built a function with no compiled-function key, which a Worker cannot run: ${code.split("\n", 1)[0] ?? ""}`,
      );
    captured.set(key, { key, parameters: [...context.keys()], code });
    // built for real as well, as MikroORM's compile command does: discovery and later steps use what it answers
    const made: unknown = original.call(Utils, context, code);
    return made;
  };
  try {
    // built while the recorder runs: the constructor already makes every entity's primary-key getter
    const orm = new MikroORM({
      ...hyperdriveOrmShape(entities),
      clientUrl: COMPILE_URL,
      ensureDatabase: false,
      metadataCache: { enabled: false },
      allowGlobalContext: false,
    });
    const metadata = orm.getMetadata();
    const hydrator = orm.config.getHydrator(metadata);
    if (!(hydrator instanceof ObjectHydrator))
      throw new TypeError("The Hyperdrive database hydrates with MikroORM's ObjectHydrator only");
    const comparator = orm.config.getComparator(metadata);
    // every function MikroORM's compile command makes, per entity (its own loop, in the same order)
    for (const meta of metadata) {
      hydrator.getEntityHydrator(meta, "full", false);
      hydrator.getEntityHydrator(meta, "full", true);
      comparator.getEntityComparator(meta.class);
      comparator.getSnapshotGenerator(meta.class);
      comparator.getResultMapper(meta);
      if (!meta.embeddable && meta.virtual !== true) {
        hydrator.getEntityHydrator(meta, "reference", false);
        hydrator.getEntityHydrator(meta, "reference", true);
      }
      if (meta.primaryKeys.length > 0) {
        comparator.getPkGetter(meta);
        comparator.getPkGetterConverted(meta);
        comparator.getPkSerializer(meta);
      }
    }
  } finally {
    Utils.createFunction = original;
  }
  const version = Utils.getORMVersion();
  const functions = [...captured.values()];
  return {
    source: [
      "// generated by compileOrmFunctions (@stackra/database/node) — do not edit; regenerate when the entities or",
      `// MikroORM change. MikroORM ${version}'s pre-compiled entity functions, for runtimes without eval (Workers).`,
      "export default {",
      `  __version: ${JSON.stringify(version)},`,
      ...functions.map(
        ({ key, parameters, code }) =>
          `  ${JSON.stringify(key)}: function (${parameters.join(", ")}) {\n    ${code.replaceAll("\n", "\n    ")}\n  },`,
      ),
      "};",
      "",
    ].join("\n"),
    count: functions.length,
    version,
  };
}
