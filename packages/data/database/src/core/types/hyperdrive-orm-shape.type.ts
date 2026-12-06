/**
 * Stackra file contract:
 * Purpose: `HyperdriveOrmShape`, the MikroORM options that decide the code MikroORM generates for each entity (its
 *          hydrators, comparators, snapshot generators, result mappers and primary-key getters): the entities, the
 *          naming strategy and the discovery settings, as `hyperdriveOrmShape` answers them.
 * Boundary: a type only. Connection, pool, logger, subscriber and cache options are left out: none of them changes a
 *           generated function, so the Hyperdrive driver adds them at connect time and the compile step never needs
 *           them.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 3: the Hyperdrive database); ADR 0097 (decision 5.4: gen emits
 *                     `EntitySchema`, no runtime scan).
 */
import type { EntitySchema } from "@mikro-orm/core";

import type { StackraNamingStrategy } from "#core/orm/stackra.naming-strategy";

/** The options that shape MikroORM's generated entity functions. */
export interface HyperdriveOrmShape {
  /** The entity schemas, in the order MikroORM discovers them (their order decides each one's compiled name). */
  readonly entities: EntitySchema[];

  /** Stackra's naming strategy, which decides every column name the generated mappers read and write. */
  readonly namingStrategy: typeof StackraNamingStrategy;

  /** Discovery with no default-value inference and no warning for a database connected with no entity. */
  readonly discovery: { readonly inferDefaultValues: false; readonly warnWhenNoEntities: false };
}
