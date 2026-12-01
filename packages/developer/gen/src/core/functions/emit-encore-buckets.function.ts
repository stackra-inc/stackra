/**
 * Stackra file contract:
 * Purpose: `emitEncoreBuckets`, the Encore object-storage buckets of a service (`stackra-encore/<member>/buckets.ts`):
 *          one `Bucket` per `.bucket.ts` class (`encoreBucketsOf`), public when the class's visibility is public, never
 *          versioned; and, for a service that declares `@stackra/filesystem`, each bucket handed to
 *          `provideEncoreBuckets` of `@stackra/filesystem/node` under its bucket key, as closures over the bucket's own
 *          methods, so the `encore_bucket` disk runs on it (`filesystem.encore.bucket` picks one).
 * Boundary: pure; written only for a service with a bucket. Each name is the manifest's (`encoreNameOf`, kind `bucket`),
 *           derived `<member>-<module>-<name>` or adopted from an existing app. Every call is a method call on the
 *           bucket itself, the only usage Encore's parser accepts; a private bucket's `publicUrl` throws instead of
 *           calling Encore's, which its parser refuses on a private bucket.
 * Runtime: isomorphic
 * Governing contract: ADR 0222 (decisions 2 to 4); ADR 0465 (one disk, `EncoreBucket`); ADR 0091 and 0124 (Encore is
 *                     generated); ADR 0294 (decision 20); STA-2933; STA-2935.
 */
import type { StackraManifest } from "@stackra/contracts";
import { camelCase } from "@stackra/support";

import { encoreBucketsOf } from "#core/functions/encore-buckets-of.function";
import { encoreNameOf } from "#core/functions/encore-name-of.function";
import { encoreServiceFolder } from "#core/functions/encore-service-folder.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** The package whose `encore_bucket` disk the buckets are handed to. */
const FILESYSTEM = "@stackra/filesystem";

/**
 * The Encore buckets file of a service, or undefined when it declares no bucket.
 *
 * @example
 * emitEncoreBuckets(ir, manifest)?.path; // "stackra-encore/catalogue/buckets.ts"
 */
export function emitEncoreBuckets(
  ir: MemberIR,
  manifest: StackraManifest,
): GeneratedFile | undefined {
  const buckets = encoreBucketsOf(ir).map((row) => ({
    ...row,
    constant: camelCase(row.class),
    name: encoreNameOf(manifest, "bucket", row.key),
  }));
  if (buckets.length === 0) return undefined;
  const provides = ir.packages?.includes(FILESYSTEM) === true;
  const header = generatedHeader({
    from: "the .bucket.ts classes under src/",
    purpose: `the Encore object-storage buckets of ${ir.package}: one per bucket class.`,
    boundary: provides
      ? "declares each bucket and hands its calls to `provideEncoreBuckets` under its bucket key, for the " +
        "`encore_bucket` disk; files never pass through a service (ADR 0222)."
      : "declares each bucket; the service declares no @stackra/filesystem, so no disk runs on them.",
    runtime: "node",
  });
  const lines = [
    header,
    ...(provides ? [`import { provideEncoreBuckets } from "${FILESYSTEM}/node";`] : []),
    'import { Bucket } from "encore.dev/storage/objects";',
    "",
    ...buckets.flatMap((bucket) => [
      `/** The \`${bucket.key}\` bucket (${bucket.class}), ${bucket.public ? "public" : "private"}. */`,
      `export const ${bucket.constant} = new Bucket(${JSON.stringify(bucket.name)}, { public: ${String(bucket.public)}, versioned: false });`,
      "",
    ]),
  ];
  if (provides)
    lines.push(
      "// The `provided` EncoreBucket driver of @stackra/filesystem reads these; every generated Encore file imports this one first.",
      "provideEncoreBuckets({",
      ...buckets.flatMap((bucket) => {
        const b = bucket.constant;
        return [
          `  ${JSON.stringify(bucket.key)}: {`,
          `    upload: (name, data, options) => ${b}.upload(name, Buffer.from(data), options),`,
          `    download: (name) => ${b}.download(name),`,
          `    exists: (name) => ${b}.exists(name),`,
          `    remove: (name) => ${b}.remove(name),`,
          `    list: (query) => ${b}.list(query),`,
          `    attrs: (name) => ${b}.attrs(name),`,
          bucket.public
            ? `    publicUrl: (name) => ${b}.publicUrl(name),`
            : `    publicUrl: () => {\n      throw new Error(${JSON.stringify(`the ${bucket.key} bucket is private: read its files through a signed download URL`)});\n    },`,
          `    signedUploadUrl: (name, options) => ${b}.signedUploadUrl(name, options),`,
          `    signedDownloadUrl: (name, options) => ${b}.signedDownloadUrl(name, options),`,
          "  },",
        ];
      }),
      "});",
      "",
    );
  return { path: `${encoreServiceFolder(ir.member)}/buckets.ts`, content: lines.join("\n") };
}
