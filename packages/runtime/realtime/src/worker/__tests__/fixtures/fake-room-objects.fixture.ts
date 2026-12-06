/**
 * Stackra file contract:
 * Purpose: test fixture: an in-memory Durable Object runtime for `RealtimeRoomObject`: `FakeState` (the hibernation
 *          WebSocket API with tags, and storage with an alarm), and `FakeRoomNamespace`, a namespace that creates one
 *          object per name on first use and can `wake` an object (a new instance over the same state, as after
 *          hibernation).
 * Boundary: test only; the test file mocks `#worker/functions/open-socket-pair.function` and
 *           `#worker/functions/upgrade-response.function` with the fakes of `fake-socket-pair.fixture` before importing
 *           this. Storage operations resolve at once, so the object's input gate is not modelled; the
 *           one-time token check still runs in order because each test awaits each connect. A `delete` of more than
 *           128 keys throws, as workerd's does, so a test catches an unbatched sweep.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 4).
 */
import type { FakeSocket } from "#worker/__tests__/fixtures/fake-socket-pair.fixture";
import { RealtimeRoomObject } from "#worker/objects/realtime-room.object";
import type { DurableObjectNamespaceLike } from "#worker/types/durable-object-namespace-like.type";
import type { DurableObjectStateLike } from "#worker/types/durable-object-state-like.type";
import type { DurableObjectStorageLike } from "#worker/types/durable-object-storage-like.type";
import type { DurableObjectStubLike } from "#worker/types/durable-object-stub-like.type";
import type { HibernatableWebSocket } from "#worker/types/hibernatable-web-socket.type";

/** An in-memory object storage. */
export class FakeStorage implements DurableObjectStorageLike {
  /** The stored values. */
  readonly values = new Map<string, unknown>();

  /** When the alarm fires, or `null`. */
  alarm: number | null = null;

  async get(key: string): Promise<unknown> {
    return structuredClone(this.values.get(key));
  }

  async put(key: string, value: unknown): Promise<void> {
    this.values.set(key, structuredClone(value));
  }

  /** Removes `keys`; more than 128 throws, workerd's limit for one call. */
  async delete(keys: string[]): Promise<number> {
    if (keys.length > 128)
      throw new RangeError(`delete takes at most 128 keys, got ${keys.length}`);
    return keys.filter((key) => this.values.delete(key)).length;
  }

  async list({ prefix }: { readonly prefix: string }): Promise<Map<string, unknown>> {
    const keys = [...this.values.keys()].filter((key) => key.startsWith(prefix)).sort();
    return new Map(keys.map((key) => [key, structuredClone(this.values.get(key))]));
  }

  async getAlarm(): Promise<number | null> {
    return this.alarm;
  }

  async setAlarm(time: number): Promise<void> {
    this.alarm = time;
  }
}

/** An in-memory object state. */
export class FakeState implements DurableObjectStateLike {
  /** Every accepted socket with its tags. */
  readonly accepted: { readonly socket: FakeSocket; readonly tags: readonly string[] }[] = [];

  readonly storage = new FakeStorage();

  /** Accepts `socket` (always a `FakeSocket` here) under `tags`. */
  acceptWebSocket(socket: HibernatableWebSocket, tags: string[] = []): void {
    this.accepted.push({ socket: socket as FakeSocket, tags });
  }

  /** The accepted sockets not yet closed, all or under `tag`. */
  getWebSockets(tag?: string): FakeSocket[] {
    return this.accepted
      .filter(
        ({ socket, tags }) => socket.readyState < 3 && (tag === undefined || tags.includes(tag)),
      )
      .map(({ socket }) => socket);
  }
}

/** A namespace of room objects by name. */
export class FakeRoomNamespace implements DurableObjectNamespaceLike {
  /** Each object's state, by name. */
  readonly states = new Map<string, FakeState>();

  /** Each object's current instance, by name. */
  readonly objects = new Map<string, RealtimeRoomObject>();

  /** Every request each object received, by name. */
  readonly requests = new Map<string, Request[]>();

  /** Names whose requests fail, as an unreachable object. */
  readonly failing = new Set<string>();

  idFromName(name: string): unknown {
    return { name };
  }

  get(id: unknown): DurableObjectStubLike {
    const { name } = id as { name: string };
    return {
      fetch: async (request: Request): Promise<Response> => {
        if (this.failing.has(name)) throw new TypeError(`object ${name} is unreachable`);
        this.requests.set(name, [...(this.requests.get(name) ?? []), request.clone()]);
        return this.object(name).fetch(request);
      },
    };
  }

  /** The object named `name`, created on first use. */
  object(name: string): RealtimeRoomObject {
    const existing = this.objects.get(name);
    if (existing !== undefined) return existing;
    const state = new FakeState();
    this.states.set(name, state);
    const object = new RealtimeRoomObject(state, {});
    this.objects.set(name, object);
    return object;
  }

  /** The state of the object named `name`. */
  state(name: string): FakeState {
    this.object(name);
    return this.states.get(name) as FakeState;
  }

  /** A new instance of `name` over its state, as the runtime makes after hibernation. */
  wake(name: string): RealtimeRoomObject {
    const object = new RealtimeRoomObject(this.state(name), {});
    this.objects.set(name, object);
    return object;
  }
}
