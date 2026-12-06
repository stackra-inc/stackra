/**
 * Stackra file contract:
 * Purpose: in-memory Durable Objects for the unit tests of the cache's `./worker` entry: `memoryObjectState()`, an
 *          object state whose storage is a `Map` with transactions that run one at a time and land all or nothing (the
 *          runtime's guarantee for one object), batch deletes, a paged prefix listing and one alarm; and
 *          `memoryNamespace(make)`, a namespace that names objects by string, builds each once from its own state, and
 *          forwards a stub's `fetch` to it.
 * Boundary: test only; structural stand-ins for `CacheObjectState` and `DurableObjectNamespaceLike`, so no workerd
 *           runs. Values are cloned on the way in and out, as the runtime's structured clone does. `failNext` makes the
 *           next stub `fetch` of one object reject, to prove a fault rejects the cache call.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0542 (conformance plan).
 */
import type { CacheObjectState } from "#worker/types/cache-object-state.type";
import type { DurableObjectNamespaceLike } from "#worker/types/durable-object-namespace-like.type";

/** The storage of an object state. */
type Storage = CacheObjectState["storage"];

/** An object state backed by maps, with what a test reads back. */
export interface MemoryObjectState extends CacheObjectState {
  /** The stored values by key. */
  readonly values: Map<string, unknown>;
  /** The alarm's time, or `null` when none is set. */
  readonly alarm: { at: number | null };
}

/** A stub-backed object: anything that answers `fetch`. */
interface FetchingObject {
  readonly fetch: (request: Request) => Promise<Response>;
}

/** A namespace of in-memory objects, with what a test reads back. */
export interface MemoryNamespace<T extends FetchingObject> extends DurableObjectNamespaceLike {
  /** Each built object by name. */
  readonly objects: Map<string, T>;
  /** Each object's state by name. */
  readonly states: Map<string, MemoryObjectState>;
  /** How many stub `fetch` calls each object answered, by name. */
  readonly calls: Map<string, number>;
  /** Makes the next stub `fetch` to the object `name` reject with a network-style error. */
  readonly failNext: (name: string) => void;
}

/** A deep copy, as the runtime's structured clone makes one. */
const copy = <T>(value: T): T => (value === undefined ? value : structuredClone(value));

/**
 * A fresh object state over empty maps.
 *
 * @example
 * const object = new CacheObject(memoryObjectState(), {});
 */
export function memoryObjectState(): MemoryObjectState {
  const values = new Map<string, unknown>();
  const alarm: { at: number | null } = { at: null };
  /** The tail of the transactions queued so far: each waits for the one before it. */
  let queue: Promise<unknown> = Promise.resolve();

  /** Storage over `read`, `write`, `remove` and `keys`, shared by the base storage and a transaction's view. */
  const over = (
    read: (key: string) => unknown,
    write: (key: string, value: unknown) => void,
    remove: (key: string) => boolean,
    keys: () => readonly string[],
  ): Storage => ({
    get: async <T>(key: string) => copy(read(key)) as T | undefined,
    put: async (key, value) => {
      write(key, copy(value));
    },
    delete: async (names) => names.filter((name) => remove(name)).length,
    list: async <T>(options: {
      readonly prefix: string;
      readonly limit?: number;
      readonly startAfter?: string;
    }) => {
      const { prefix, limit, startAfter } = options;
      const names = keys()
        .filter((key) => key.startsWith(prefix) && (startAfter === undefined || key > startAfter))
        .sort()
        .slice(0, limit ?? Number.POSITIVE_INFINITY);
      return new Map(names.map((key): [string, T] => [key, copy(read(key)) as T]));
    },
    transaction: <T>(work: (txn: Storage) => Promise<T>): Promise<T> => {
      const staged = new Map<string, { value: unknown } | undefined>();
      /** What the transaction reads under `key`: its own staged write first, then the stored value. */
      const readStaged = (key: string): unknown =>
        staged.has(key) ? staged.get(key)?.value : read(key);
      const view = over(
        readStaged,
        (key, value) => {
          staged.set(key, { value });
        },
        (key) => {
          const existed = readStaged(key) !== undefined;
          staged.set(key, undefined);
          return existed;
        },
        () =>
          [...new Set([...keys(), ...staged.keys()])].filter(
            (key) => readStaged(key) !== undefined,
          ),
      );
      const run = queue.then(async () => {
        const result = await work(view);
        for (const [key, entry] of staged)
          if (entry === undefined) remove(key);
          else write(key, entry.value);
        return result;
      });
      queue = run.catch(() => undefined);
      return run;
    },
    getAlarm: async () => alarm.at,
    setAlarm: async (at) => {
      alarm.at = at;
    },
  });

  const storage = over(
    (key) => values.get(key),
    (key, value) => {
      values.set(key, value);
    },
    (key) => values.delete(key),
    () => [...values.keys()],
  );
  return { storage, values, alarm };
}

/**
 * A namespace whose objects `make` builds from a fresh `memoryObjectState()`, one per name.
 *
 * @example
 * const namespace = memoryNamespace((state) => new CacheObject(state, {}));
 */
export function memoryNamespace<T extends FetchingObject>(
  make: (state: MemoryObjectState) => T,
): MemoryNamespace<T> {
  const objects = new Map<string, T>();
  const states = new Map<string, MemoryObjectState>();
  const calls = new Map<string, number>();
  const failing = new Set<string>();
  const objectOf = (name: string): T => {
    const existing = objects.get(name);
    if (existing !== undefined) return existing;
    const state = memoryObjectState();
    const built = make(state);
    states.set(name, state);
    objects.set(name, built);
    return built;
  };
  return {
    objects,
    states,
    calls,
    failNext: (name) => {
      failing.add(name);
    },
    idFromName: (name) => ({ name }),
    get: (id) => {
      const { name } = id as { readonly name: string };
      return {
        fetch: async (request) => {
          calls.set(name, (calls.get(name) ?? 0) + 1);
          if (failing.delete(name)) throw new TypeError(`Network connection lost to ${name}`);
          return objectOf(name).fetch(request);
        },
      };
    },
  };
}
