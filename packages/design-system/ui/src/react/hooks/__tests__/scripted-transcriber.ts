/**
 * Stackra file contract:
 * Purpose: `scriptedTranscriber()`, a voice transcriber the transcript-mode tests drive by hand: each result the test
 *          says reaches the reader in order, and a session ends on an abort, on `end()`, or with an error.
 * Boundary: test support only; no microphone and no audio, only words.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 25); STA-3328.
 */

/** One result a transcriber yields. */
type Result = { readonly text: string; readonly final: boolean };

/**
 * A transcriber the test drives: `say` hands a result to the reader, `end` finishes the session (with an error, or
 * not), and `signals` keeps each session's abort signal; an abort ends the session.
 *
 * @returns the transcriber and its controls.
 * @example
 * const fake = scriptedTranscriber(); fake.say({ text: "hi", final: true });
 */
export function scriptedTranscriber(): {
  readonly transcriber: {
    readonly onDevice: true;
    readonly start: (options: {
      readonly locale: string;
      readonly signal: AbortSignal;
    }) => AsyncIterable<Result>;
  };
  readonly signals: AbortSignal[];
  readonly say: (result: Result) => void;
  readonly end: (error?: unknown) => void;
} {
  const queue: Result[] = [];
  const signals: AbortSignal[] = [];
  let finished: { readonly error?: unknown } | undefined;
  let waiting:
    | {
        readonly resolve: (result: IteratorResult<Result>) => void;
        readonly reject: (error: unknown) => void;
      }
    | undefined;
  const settle = () => {
    const reader = waiting;
    if (reader === undefined) return;
    const next = queue.shift();
    if (next !== undefined) {
      waiting = undefined;
      reader.resolve({ value: next, done: false });
    } else if (finished !== undefined) {
      waiting = undefined;
      if (finished.error === undefined) reader.resolve({ value: undefined, done: true });
      else reader.reject(finished.error);
    }
  };
  const end = (error?: unknown) => {
    finished = error === undefined ? {} : { error };
    settle();
  };
  return {
    transcriber: {
      onDevice: true,
      start: ({ signal }) => {
        signals.push(signal);
        queue.length = 0;
        finished = undefined;
        signal.addEventListener("abort", () => end());
        return {
          [Symbol.asyncIterator]: () => ({
            next: () =>
              new Promise<IteratorResult<Result>>((resolve, reject) => {
                waiting = { resolve, reject };
                settle();
              }),
          }),
        };
      },
    },
    signals,
    say: (result) => {
      queue.push(result);
      settle();
    },
    end,
  };
}
