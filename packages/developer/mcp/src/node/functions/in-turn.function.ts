/**
 * Stackra file contract:
 * Purpose: `inTurn(key, work)`, runs `work` after every earlier `work` for the same key has settled, one at a time:
 *          how the generators serialise their calls per service, so two `generate_*` calls on one member never plan
 *          the same migration number or run gen over it at once (the local MCP dispatches requests concurrently).
 * Boundary: in-process only; holds one promise per key while calls wait and drops it when the last one settles. Calls
 *           for different keys run side by side. A failing `work` releases the turn like a passing one.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (review L2).
 */

/** The last call in line, by key. */
const LINES = new Map<string, Promise<unknown>>();

/**
 * Runs `work` in its turn for `key` and answers its result.
 *
 * @param key - what the calls share (the member's real root).
 * @param work - the call.
 * @example
 * await inTurn("/repo/services/example", () => generate());
 */
export async function inTurn<T>(key: string, work: () => Promise<T>): Promise<T> {
  const before = LINES.get(key) ?? Promise.resolve();
  const mine = before.then(work, work);
  const settled = mine.then(
    () => undefined,
    () => undefined,
  );
  LINES.set(key, settled);
  try {
    return await mine;
  } finally {
    if (LINES.get(key) === settled) LINES.delete(key);
  }
}
