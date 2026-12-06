/**
 * Stackra file contract:
 * Purpose: `hyperdriveOrmShape(entities)`, the MikroORM options that decide the code MikroORM generates per entity,
 *          shared by the two places that must agree on it: `HyperdriveDatabaseDriver.connect`, which runs on Workers,
 *          and `compileOrmFunctions`, which generates that code ahead of time in Node. Workers forbid `new Function`,
 *          so the driver runs MikroORM's pre-compiled functions (its `compiledFunctions` option); each function is
 *          looked up by a key made of the entity's compiled name and the function's kind, and its body must be the
 *          one MikroORM would have generated at runtime. Building both configurations from this one function keeps
 *          the two from drifting apart.
 * Boundary: pure: answers options, connects nothing. Holds only what changes a generated function (see
 *           `HyperdriveOrmShape`); the driver adds its connection, logger, subscribers and caches itself.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 3: the Hyperdrive database); ADR 0097 (decision 5.4).
 */
import type { EntitySchema } from "@mikro-orm/core";

import { StackraNamingStrategy } from "#core/orm/stackra.naming-strategy";
import type { HyperdriveOrmShape } from "#core/types/hyperdrive-orm-shape.type";

/**
 * The code-shaping options of the Hyperdrive database for `entities`.
 *
 * @example
 * new MikroORM({ ...hyperdriveOrmShape(entities), clientUrl, compiledFunctions });
 */
export function hyperdriveOrmShape(entities: Iterable<EntitySchema>): HyperdriveOrmShape {
  return {
    entities: [...entities],
    namingStrategy: StackraNamingStrategy,
    // a raw-SQL driver (idempotency, rate limits, holds) connects with no entities registered
    discovery: { inferDefaultValues: false, warnWhenNoEntities: false },
  };
}
