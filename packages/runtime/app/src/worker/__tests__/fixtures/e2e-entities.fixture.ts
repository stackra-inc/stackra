/**
 * Stackra file contract:
 * Purpose: the entities of the Workers end-to-end fixture service: `E2eNote`, a tenant's note as the ORM maps
 *          `e2e.notes`, and `E2E_ENTITIES`, the list the fixture connects its Hyperdrive database with. Shared by the
 *          two sides that must agree on it: `e2e-worker.fixture.ts` (the Worker, which reads and writes notes through
 *          MikroORM) and `workers-e2e.worker.test.ts` (Node, which runs `compileOrmFunctions` over the same list before
 *          bundling, because workerd refuses the code MikroORM would otherwise generate at runtime).
 * Boundary: test data only; never published (`src/**\/__tests__` is outside every entry). Imports nothing a Worker
 *           cannot load and nothing Node cannot load: only `EntitySchema` from @stackra/database. It registers
 *           nothing, so the fixture's entity set is exactly this list in both places.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 3 and 11); ADR 0097 (decision 5.4: `EntitySchema`, no runtime scan).
 */
import { EntitySchema } from "@stackra/database";

/** A tenant's note (`e2e.notes`): written and read inside its tenant's scope only, under row-level security. */
export class E2eNote {
  /** Assigned by the database (`serial`), so a new note leaves it out. */
  declare id?: number;

  /** The tenant's scope id, which the row-level-security policy compares with `app.scope_id`. */
  declare scopeId: string;

  /** The note's text. */
  declare body: string;
}

/** `e2e.notes` (see `e2e-schema.sql`). */
const E2eNoteSchema = new EntitySchema<E2eNote>({
  class: E2eNote,
  schema: "e2e",
  tableName: "notes",
  properties: {
    id: { type: "integer", primary: true, autoincrement: true },
    scopeId: { type: "string" },
    body: { type: "string" },
  },
});

/** Every entity of the fixture service, in the order both sides discover them. */
export const E2E_ENTITIES: readonly EntitySchema[] = [E2eNoteSchema];
