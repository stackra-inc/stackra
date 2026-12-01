/**
 * Stackra file contract:
 * Purpose: `emitEncoreCache`, the Encore cache of a service that runs the `encore` `Cache` driver
 *          (`stackra-encore/<member>/cache.ts`): one `CacheCluster` (evicting the least recently used key under memory pressure, as a cache should,
 *          unless an adopted cluster locks another policy; or `CacheCluster.named` for a cluster the app declares
 *          once elsewhere and its services share) and its two keyspaces, the entries (`StringKeyspace`, JSON text with its expiry)
 *          and the sets (`StringSetKeyspace`, the keys a key covers and the keys carrying a tag), handed to
 *          `provideEncoreCache` of `@stackra/cache/node` under the member key (one slot per member, STA-2949) as
 *          closures over Encore's own methods. Keyspaces the app declares itself stay in the app's code: this file
 *          never declares them.
 * Boundary: pure; written only when runway selects `config.cache.driver: encore` (`usesEncoreCache`). The cluster and
 *           keyspace names come from the manifest's `encore` section (`encoreNameOf`), so an adopted or locked name is
 *           the one Encore provisions. Each keyspace call is a method call on the keyspace itself, the only usage
 *           Encore's parser accepts. Lifetimes arrive in whole milliseconds and leave as Encore's `expireIn`; Encore's
 *           `CacheKeyExists` is the one error `setIfNotExists` answers as false.
 * Runtime: isomorphic
 * Governing contract: ADR 0150 (decisions 1, 2 and 4); ADR 0091 and 0124 (Encore is generated); ADR 0294 (decision
 *                     20); STA-2933; STA-2935; STA-2949.
 */
import type { EncoreResource, StackraManifest } from "@stackra/contracts";

import { DEFAULT_EVICTION_POLICY } from "#core/constants/default-eviction-policy.constant";

import { encoreNameOf } from "#core/functions/encore-name-of.function";
import { encoreServiceFolder } from "#core/functions/encore-service-folder.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import { usesEncoreCache } from "#core/functions/uses-encore-cache.function";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** The cluster's declaration: its own, with the locked policy, or a reference to the one the app declares elsewhere. */
function clusterLines(name: string, row: EncoreResource | undefined): string[] {
  if (row?.declared === "elsewhere")
    return [
      "/** The app's cache cluster, declared once elsewhere in the app and shared by its services: referenced, never re-declared. */",
      `export const cacheCluster = CacheCluster.named(${JSON.stringify(name)});`,
    ];
  const policy = row?.evictionPolicy ?? DEFAULT_EVICTION_POLICY;
  return [
    policy === DEFAULT_EVICTION_POLICY
      ? "/** The service's cache cluster: under memory pressure Redis evicts the least recently used key. */"
      : `/** The service's cache cluster, with the \`${policy}\` eviction policy the existing cluster runs with. */`,
    `export const cacheCluster = new CacheCluster(${JSON.stringify(name)}, { evictionPolicy: ${JSON.stringify(policy)} });`,
  ];
}

/**
 * The Encore cache file of a service, or undefined when runway never selects the `encore` cache driver.
 *
 * @example
 * emitEncoreCache(ir, manifest)?.path; // "stackra-encore/shop/cache.ts"
 */
export function emitEncoreCache(
  ir: MemberIR,
  manifest: StackraManifest,
): GeneratedFile | undefined {
  if (!usesEncoreCache(ir)) return undefined;
  const header = generatedHeader({
    from: "runway.yaml (config.cache.driver: encore)",
    purpose: `the Encore cache cluster and keyspaces of ${ir.package}, which the \`encore\` cache driver runs on.`,
    boundary:
      "declares the cluster and its two keyspaces and hands their calls to `provideEncoreCache`; the driver keeps the " +
      "entry format, tags and sets, and no other service reads these keyspaces.",
    runtime: "node",
  });
  const cluster = encoreNameOf(manifest, "cluster", "cache");
  const row = manifest.encore?.resources.find(
    (resource) => resource.kind === "cluster" && resource.subject === "cache",
  );
  const entries = encoreNameOf(manifest, "keyspace", "cache.entries");
  const sets = encoreNameOf(manifest, "keyspace", "cache.sets");
  return {
    path: `${encoreServiceFolder(ir.member)}/cache.ts`,
    content: [
      header,
      'import { provideEncoreCache } from "@stackra/cache/node";',
      "import {",
      "  CacheCluster,",
      "  CacheKeyExists,",
      "  expireIn,",
      "  StringKeyspace,",
      "  StringSetKeyspace,",
      '} from "encore.dev/storage/cache";',
      "",
      ...clusterLines(cluster, row),
      "",
      "/** The cache's entries: each value as JSON text with its expiry. */",
      `const entries = new StringKeyspace<string>(cacheCluster, { keyPattern: ${JSON.stringify(entries)} });`,
      "",
      "/** The cache's sets: the keys a key covers and the keys carrying a tag, each member with its instant. */",
      `const sets = new StringSetKeyspace<string>(cacheCluster, { keyPattern: ${JSON.stringify(sets)} });`,
      "",
      "// The `encore` cache driver of @stackra/cache runs on these calls; every generated Encore file imports this one first.",
      `provideEncoreCache(${JSON.stringify(ir.member)}, {`,
      "  get: (key) => entries.get(key),",
      "  set: (key, text, milliseconds) => entries.set(key, text, { expiry: expireIn(milliseconds) }),",
      "  setIfNotExists: async (key, text, milliseconds) => {",
      "    try {",
      "      await entries.setIfNotExists(key, text, { expiry: expireIn(milliseconds) });",
      "      return true;",
      "    } catch (error) {",
      "      if (error instanceof CacheKeyExists) return false;",
      "      throw error;",
      "    }",
      "  },",
      "  delete: async (key) => {",
      "    await entries.delete(key);",
      "  },",
      "  setAdd: async (set, member, milliseconds) => {",
      "    await sets.with({ expiry: expireIn(milliseconds) }).add(set, member);",
      "  },",
      "  setItems: (set) => sets.items(set),",
      "  setRemove: async (set, members) => {",
      "    await sets.remove(set, ...members);",
      "  },",
      "  setDelete: async (set) => {",
      "    await sets.delete(set);",
      "  },",
      "});",
      "",
    ].join("\n"),
  };
}
