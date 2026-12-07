/**
 * Stackra file contract:
 * Purpose: `importCollector(reserved)`, the import bookkeeping of an emitter that prints classes by local name: the
 *          imports gathered per module (each name type-only until a value use needs it), the names already taken
 *          (`reserved` first), and `ref`, which imports a class once and answers the name it is printed by, a clash
 *          getting a numbered alias. Shared by the Encore adapter (`emitEncoreApi`) and the Workers route table
 *          (`emitWorkerRoutes`), which print the same action and controller references.
 * Boundary: pure bookkeeping in plain maps; printing the import lines stays with `importLines`. `taken` is handed
 *           back so an emitter can reserve more names (wire types) before any class takes one.
 * Runtime: isomorphic
 * Governing contract: ADR 0295 (decision 8: generated files); ADR 0542 (decision 1: the Workers route table).
 */
import type { ClassRef } from "#core/types/class-ref.type";

/**
 * A fresh import collector with `reserved` taken.
 *
 * @example
 * const { imports, use, ref } = importCollector(["routes"]);
 * ref({ name: "CreateOrder", from: "#modules/orders/actions/create-order.action" }); // "CreateOrder"
 */
export function importCollector(reserved: Iterable<string>): {
  readonly imports: Map<string, Map<string, boolean>>;
  readonly taken: Set<string>;
  readonly use: (from: string, name: string, typeOnly: boolean) => void;
  readonly ref: (target: ClassRef, typeOnly?: boolean) => string;
} {
  const imports = new Map<string, Map<string, boolean>>();
  const local = new Map<string, string>();
  const taken = new Set(reserved);
  const use = (from: string, name: string, typeOnly: boolean): void => {
    const names = imports.get(from) ?? new Map<string, boolean>();
    names.set(name, typeOnly && names.get(name) !== false);
    imports.set(from, names);
  };
  const ref = (target: ClassRef, typeOnly = false): string => {
    const key = `${target.from}#${target.name}`;
    let name = local.get(key);
    if (name === undefined) {
      name = target.name;
      for (let index = 2; taken.has(name); index += 1) name = `${target.name}${index}`;
      taken.add(name);
      local.set(key, name);
    }
    use(target.from, name === target.name ? name : `${target.name} as ${name}`, typeOnly);
    return name;
  };
  return { imports, taken, use, ref };
}
