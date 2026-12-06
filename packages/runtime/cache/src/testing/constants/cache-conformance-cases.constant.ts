/**
 * Stackra file contract:
 * Purpose: `CACHE_CONFORMANCE_CASES`, the rules of the `Cache` port as runnable cases: a value reads back until its ttl
 *          and not after, `forget` drops a key and the keys it covers and nothing else, `forgetTag` drops its tagged
 *          entries and nothing else, `remember` loads once and shares a load in flight, `add` stores only over nothing,
 *          and two namespaces never meet (read, write, load, forget, forget-tag; a namespace that is a prefix of
 *          another or holds a slash stays its own; the shared namespace sees neither). The namespace case is the
 *          former per-driver `CacheNamespace` conformance test of ADR 0150's enforcement, made shared.
 * Boundary: test code only, in the `./testing` entry, vendor-neutral and free of any test framework. Each case gets a
 *           fresh cache over the run's harness, whose namespace starts at a name unique to the run, so a store shared
 *           with other tests is safe. Keys are written as `<owner>:<part>` text, the shape `CacheKey.of` gives.
 * Runtime: isomorphic
 * Governing contract: ADR 0150 (decisions 1, 2 and 4, and decision 2's enforcement); ADR 0142; ADR 0542 (conformance
 *                     plan); STA-1442.
 */
import { Duration } from "@stackra/contracts";

import type { CacheKey } from "#contracts/types/cache-key.type";
import type { CacheConformanceCase } from "#testing/types/cache-conformance-case.type";

/** The cache key of `parts` joined by `:`, as `CacheKey.of` writes one. */
const key = (...parts: readonly string[]): CacheKey => parts.join(":") as CacheKey;

/** A lifetime long enough for every case: ten minutes. */
const TEN_MINUTES = Duration.minutes(10);

/** `[rule]` when `held` is false, else nothing. */
const unless = (held: boolean, rule: string): string[] => (held ? [] : [rule]);

/** `[rule]` when `got` and `want` differ as JSON, else nothing. */
const same = (got: unknown, want: unknown, rule: string): string[] =>
  unless(JSON.stringify(got) === JSON.stringify(want), `${rule} (got ${JSON.stringify(got)})`);

/** The cache rules. */
export const CACHE_CONFORMANCE_CASES: readonly CacheConformanceCase[] = [
  {
    id: "cache.put-get",
    run: async ({ cache, advance }) => {
      const value = { name: "Lamp", sizes: [1, 2], nested: { on: true } };
      await cache.put(key("Item", "1"), value, Duration.minutes(1));
      const misses = same(
        await cache.get(key("Item", "1")),
        value,
        "a put value did not read back equal",
      );
      advance(59_999);
      misses.push(
        ...same(
          await cache.get(key("Item", "1")),
          value,
          "a value was gone before its ttl ran out",
        ),
      );
      advance(1);
      misses.push(
        ...same(
          await cache.get(key("Item", "1")),
          undefined,
          "a value was still read after its ttl",
        ),
      );
      await cache.put(key("Item", "2"), "old", TEN_MINUTES);
      await cache.put(key("Item", "2"), "new", TEN_MINUTES);
      misses.push(
        ...same(await cache.get(key("Item", "2")), "new", "a second put did not replace the first"),
      );
      await cache.put(key("Item", "3"), "kept", TEN_MINUTES);
      await cache.put(key("Item", "3"), "gone", Duration.seconds(0));
      misses.push(
        ...same(await cache.get(key("Item", "3")), undefined, "a put with a zero ttl left a value"),
      );
      misses.push(
        ...same(await cache.get(key("Item", "missing")), undefined, "a missing key read a value"),
      );
      return misses;
    },
  },
  {
    id: "cache.forget",
    run: async ({ cache }) => {
      await cache.put(key("Item", "1"), "base", TEN_MINUTES);
      await cache.put(key("Item", "1", "en"), "en", TEN_MINUTES);
      await cache.put(key("Item", "10"), "other record", TEN_MINUTES);
      await cache.put(key("Other", "1"), "other model", TEN_MINUTES);
      await cache.forget(key("Item", "1"));
      const misses = same(await cache.get(key("Item", "1")), undefined, "forget left its own key");
      misses.push(
        ...same(await cache.get(key("Item", "1", "en")), undefined, "forget left a key it covers"),
      );
      misses.push(
        ...same(
          await cache.get(key("Item", "10")),
          "other record",
          "forget dropped a key that only shares its text prefix",
        ),
      );
      await cache.forget(key("Item"));
      misses.push(
        ...same(
          await cache.get(key("Item", "10")),
          undefined,
          "forget of a model left one of its keys",
        ),
      );
      misses.push(
        ...same(
          await cache.get(key("Other", "1")),
          "other model",
          "forget dropped another model's key",
        ),
      );
      return misses;
    },
  },
  {
    id: "cache.tags",
    run: async ({ cache }) => {
      const red = key("Tag", "red");
      const blue = key("Tag", "blue");
      await cache.put(key("Item", "a"), "a", TEN_MINUTES, { tags: [red] });
      await cache.put(key("Item", "b"), "b", TEN_MINUTES, { tags: [red, blue] });
      await cache.put(key("Item", "c"), "c", TEN_MINUTES, { tags: [blue] });
      await cache.put(key("Item", "d"), "d", TEN_MINUTES);
      await cache.forgetTag(red);
      const misses = same(
        [await cache.get(key("Item", "a")), await cache.get(key("Item", "b"))],
        [undefined, undefined],
        "forgetTag left an entry carrying the tag",
      );
      misses.push(
        ...same(
          [await cache.get(key("Item", "c")), await cache.get(key("Item", "d"))],
          ["c", "d"],
          "forgetTag dropped an entry without the tag",
        ),
      );
      await cache.forgetTag(blue);
      misses.push(
        ...same(
          await cache.get(key("Item", "c")),
          undefined,
          "a second tag's forget left its entry",
        ),
      );
      misses.push(
        ...same(await cache.get(key("Item", "d")), "d", "a tag's forget dropped an untagged entry"),
      );
      return misses;
    },
  },
  {
    id: "cache.remember",
    run: async ({ cache, advance }) => {
      let loads = 0;
      const load = (): { readonly n: number } => {
        loads += 1;
        return { n: loads };
      };
      const first = await cache.remember(key("Item", "1"), Duration.minutes(1), load);
      const second = await cache.remember(key("Item", "1"), Duration.minutes(1), load);
      const misses = same(second, first, "remember did not serve the stored value");
      misses.push(...unless(loads === 1, `remember loaded ${loads} times for one key`));
      misses.push(
        ...same(await cache.get(key("Item", "1")), first, "remember did not store what it loaded"),
      );
      let slow = 0;
      const slowLoad = async (): Promise<string> => {
        slow += 1;
        await Promise.resolve();
        return "shared";
      };
      const both = await Promise.all([
        cache.remember(key("Item", "2"), TEN_MINUTES, slowLoad),
        cache.remember(key("Item", "2"), TEN_MINUTES, slowLoad),
      ]);
      misses.push(
        ...same(both, ["shared", "shared"], "concurrent remember calls answered differently"),
      );
      misses.push(...unless(slow === 1, `concurrent remember calls ran ${slow} loads`));
      advance(60_000);
      await cache.remember(key("Item", "1"), Duration.minutes(1), load);
      misses.push(...unless(loads === 2, "remember did not load again after the ttl"));
      return misses;
    },
  },
  {
    id: "cache.add",
    run: async ({ cache }) => {
      const misses = unless(
        await cache.add(key("Nonce", "1"), "first", TEN_MINUTES),
        "add over nothing did not store",
      );
      misses.push(
        ...same(await cache.get(key("Nonce", "1")), "first", "add did not store its value"),
      );
      misses.push(
        ...unless(
          !(await cache.add(key("Nonce", "1"), "second", TEN_MINUTES)),
          "add over a live value stored",
        ),
      );
      misses.push(
        ...same(await cache.get(key("Nonce", "1")), "first", "a refused add changed the value"),
      );
      await cache.put(key("Nonce", "2"), "put", TEN_MINUTES);
      misses.push(
        ...unless(
          !(await cache.add(key("Nonce", "2"), "added", TEN_MINUTES)),
          "add over a put value stored",
        ),
      );
      await cache.forget(key("Nonce", "1"));
      misses.push(
        ...unless(
          await cache.add(key("Nonce", "1"), "third", TEN_MINUTES),
          "add after forget did not store",
        ),
      );
      const racing = await Promise.all(
        Array.from({ length: 5 }, (_, index) =>
          cache.add(key("Nonce", "race"), index, TEN_MINUTES),
        ),
      );
      misses.push(
        ...unless(
          racing.filter(Boolean).length === 1,
          `${racing.filter(Boolean).length} of 5 concurrent adds of one key stored`,
        ),
      );
      return misses;
    },
  },
  {
    id: "cache.namespace",
    run: async ({ cache, use }) => {
      const item = key("Item", "1");
      const misses: string[] = [];
      use("a");
      await cache.put(item, "a", TEN_MINUTES);
      use("b");
      misses.push(...same(await cache.get(item), undefined, "a namespace read another's value"));
      use("");
      misses.push(
        ...same(await cache.get(item), undefined, "the shared namespace read a scoped value"),
      );
      use("b");
      await cache.put(item, "b", TEN_MINUTES);
      use("a");
      misses.push(
        ...same(await cache.get(item), "a", "a namespace's write replaced another's value"),
      );
      use("c");
      misses.push(
        ...same(
          await cache.remember(item, TEN_MINUTES, () => "c"),
          "c",
          "remember served another namespace's value instead of loading",
        ),
      );
      use("a");
      await cache.put(key("Item", "1", "en"), "a-en", TEN_MINUTES);
      use("b");
      await cache.put(key("Item", "1", "en"), "b-en", TEN_MINUTES);
      await cache.forget(key("Item"));
      misses.push(
        ...same(
          await cache.get(key("Item", "1", "en")),
          undefined,
          "forget left its own namespace's key",
        ),
      );
      use("a");
      misses.push(
        ...same(
          await cache.get(key("Item", "1", "en")),
          "a-en",
          "forget reached another namespace",
        ),
      );
      use("ab");
      await cache.put(item, "ab", TEN_MINUTES);
      use("a/x");
      await cache.put(item, "slash", TEN_MINUTES);
      use("a");
      await cache.forget(key("Item"));
      use("ab");
      misses.push(
        ...same(await cache.get(item), "ab", "forget reached a namespace it is a prefix of"),
      );
      use("a/x");
      misses.push(
        ...same(await cache.get(item), "slash", "forget reached a namespace holding a slash"),
      );
      const tag = key("Tag", "t");
      use("a");
      await cache.put(key("Item", "2"), "a", TEN_MINUTES, { tags: [tag] });
      use("b");
      await cache.put(key("Item", "2"), "b", TEN_MINUTES, { tags: [tag] });
      await cache.forgetTag(tag);
      misses.push(
        ...same(
          await cache.get(key("Item", "2")),
          undefined,
          "forgetTag left its own namespace's entry",
        ),
      );
      use("a");
      misses.push(
        ...same(await cache.get(key("Item", "2")), "a", "forgetTag reached another namespace"),
      );
      return misses;
    },
  },
];
