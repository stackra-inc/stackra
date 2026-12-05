/**
 * Stackra file contract:
 * Purpose: `resultStream()`, a small push-to-pull bridge: an event-driven recogniser pushes its results, ends or
 *          fails, and the dictation's caller reads them as an async iterable, in order, with nothing dropped.
 * Boundary: no timers and no platform API; one reader. A result pushed after the end is ignored; a failure ends the
 *           iterable by rejecting the reader's next read with the error.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 25: the `DictationPort`'s `start` yields an async iterable); STA-3328.
 */

/**
 * A stream the producer pushes into and the reader iterates.
 *
 * @returns `push`, `end` and `fail` for the producer, and `results` for the reader.
 * @example
 * const stream = resultStream<string>(); stream.push("a"); stream.end(); for await (const r of stream.results) {}
 */
export function resultStream<T>(): {
  readonly push: (value: T) => void;
  readonly end: () => void;
  readonly fail: (error: unknown) => void;
  readonly results: AsyncIterable<T>;
} {
  const queue: T[] = [];
  let done = false;
  let failure: { readonly error: unknown } | undefined;
  // The reader waiting for the next value, if it is ahead of the producer.
  let waiting:
    | {
        readonly resolve: (result: IteratorResult<T>) => void;
        readonly reject: (error: unknown) => void;
      }
    | undefined;
  const settle = () => {
    const reader = waiting;
    if (reader === undefined) return;
    if (queue.length > 0) {
      waiting = undefined;
      reader.resolve({ value: queue.shift() as T, done: false });
    } else if (failure !== undefined) {
      waiting = undefined;
      reader.reject(failure.error);
    } else if (done) {
      waiting = undefined;
      reader.resolve({ value: undefined, done: true });
    }
  };
  const next = (): Promise<IteratorResult<T>> =>
    new Promise((resolve, reject) => {
      waiting = { resolve, reject };
      settle();
    });
  return {
    push: (value) => {
      if (done) return;
      queue.push(value);
      settle();
    },
    end: () => {
      done = true;
      settle();
    },
    fail: (error) => {
      if (done) return;
      failure = { error };
      done = true;
      settle();
    },
    results: { [Symbol.asyncIterator]: () => ({ next }) },
  };
}
