/**
 * Stackra file contract:
 * Purpose: unit tests of `compileOrmFunctions`: it answers an ES module holding every entity function MikroORM looks
 *          up (primary-key getters, serializers, snapshot generators, result mappers, comparators and the four
 *          hydrators), keyed as MikroORM keys them and stamped with MikroORM's version; MikroORM configured with that
 *          module's default export, from the same `hyperdriveOrmShape`, builds and hydrates an entity with every
 *          function looked up and none generated; and `Utils.createFunction` is MikroORM's own again afterwards.
 * Boundary: test only, in Node (where `new Function` is allowed, so a missing function would silently be generated:
 *           the spy on `Utils.createFunction` is what proves none was). The module is written to a temporary file and
 *           imported, as a bundler would take it. No database: the synchronous constructor opens no socket.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 3).
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { EntitySchema, Utils } from "@mikro-orm/core";
import type { CompiledFunctions } from "@mikro-orm/core";
import { MikroORM } from "@mikro-orm/postgresql";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { hyperdriveOrmShape } from "#core/functions/hyperdrive-orm-shape.function";
import { compileOrmFunctions } from "#node/functions/compile-orm-functions.function";

/** A tenant's note: the entity the tests compile. */
class CompiledNote {
  declare id: number;

  declare scopeId: string;

  declare body: string;
}

const CompiledNoteSchema = new EntitySchema<CompiledNote>({
  class: CompiledNote,
  schema: "notes",
  tableName: "compiled_notes",
  properties: {
    id: { type: "integer", primary: true, autoincrement: true },
    scopeId: { type: "string" },
    body: { type: "string" },
  },
});

/** The temporary folders the tests wrote, removed after each test. */
const folders: string[] = [];

afterEach(() => {
  vi.restoreAllMocks();
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

/** The default export of the module `source`, written to a file and imported. */
async function load(source: string): Promise<CompiledFunctions> {
  const folder = mkdtempSync(join(tmpdir(), "stackra-orm-functions-"));
  folders.push(folder);
  const file = join(folder, "orm-functions.mjs");
  writeFileSync(file, source);
  const loaded = (await import(/* @vite-ignore */ pathToFileURL(file).href)) as {
    readonly default: CompiledFunctions;
  };
  return loaded.default;
}

describe(compileOrmFunctions, () => {
  it("answers every function MikroORM looks up for an entity, keyed as it looks them up", async () => {
    const compiled = compileOrmFunctions([CompiledNoteSchema]);
    expect(compiled.version).toBe(Utils.getORMVersion());
    const functions = await load(compiled.source);
    expect(functions["__version"]).toBe(compiled.version);
    const keys = Object.keys(functions).filter((key) => key !== "__version");
    expect(keys).toHaveLength(compiled.count);
    expect(new Set(keys)).toEqual(
      new Set([
        "comparator-CompiledNote",
        "hydrator-CompiledNote-full-false",
        "hydrator-CompiledNote-full-true",
        "hydrator-CompiledNote-reference-false",
        "hydrator-CompiledNote-reference-true",
        "pkGetter-CompiledNote",
        "pkGetterConverted-CompiledNote",
        "pkSerializer-CompiledNote",
        "resultMapper-CompiledNote",
        "snapshotGenerator-CompiledNote",
      ]),
    );
  });

  it("lets MikroORM build and hydrate the entity with every function looked up and none generated", async () => {
    const compiledFunctions = await load(compileOrmFunctions([CompiledNoteSchema]).source);
    const created = vi.spyOn(Utils, "createFunction");
    const orm = new MikroORM({
      ...hyperdriveOrmShape([CompiledNoteSchema]),
      clientUrl: "postgresql://localhost/stackra",
      ensureDatabase: false,
      metadataCache: { enabled: false },
      compiledFunctions,
    });
    const em = orm.em.fork();
    const note = em.create(CompiledNote, { id: 7, scopeId: "scp_acme", body: "hello" });
    expect(note).toBeInstanceOf(CompiledNote);
    expect(em.getComparator().prepareEntity(note)).toMatchObject({ id: 7, body: "hello" });
    expect(created.mock.calls.length).toBeGreaterThan(0);
    // each call found its function: MikroORM fell back to `new Function` for none of them
    for (const [, , given, key] of created.mock.calls)
      expect(key === undefined ? undefined : given?.[key]).toBeTypeOf("function");
  });

  it("puts MikroORM's own createFunction back once it has compiled", () => {
    const original = Utils.createFunction;
    compileOrmFunctions([CompiledNoteSchema]);
    expect(Utils.createFunction).toBe(original);
  });
});
