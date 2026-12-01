/**
 * Stackra file contract:
 * Purpose: `encoreBucketsOf`, the buckets a service declares (its `.bucket.ts` classes, ADR 0222), each with its key
 *          (`catalogue.product_images`: the module and the file stem in snake_case, as `@stackra/media` registers it),
 *          its class and whether it is public (`Bucket({ visibility: BucketVisibility.Public })`): one Encore `Bucket`
 *          each (`emitEncoreBuckets`), named through the manifest's `encore` section.
 * Boundary: pure; reads `ir.classes`. An abstract bucket class is a base, not a bucket. A visibility gen cannot read as
 *           `"public"` is private: a bucket is never made public by accident. Sorted by key. None for a member that is
 *           not a service.
 * Runtime: isomorphic
 * Governing contract: ADR 0222 (decisions 2 to 4: buckets); ADR 0294 (decision 20: one formula per identity); ADR 0124;
 *                     STA-2933; STA-2935.
 */
import { snakeCase } from "@stackra/support";

import type { EncoreBucketRow } from "#core/types/encore-bucket-row.type";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The buckets of a service.
 *
 * @example
 * encoreBucketsOf(ir); // [{ key: "catalogue.product_images", class: "ProductImagesBucket", public: true }]
 */
export function encoreBucketsOf(ir: MemberIR): EncoreBucketRow[] {
  if (ir.layout !== "service") return [];
  const rows: EncoreBucketRow[] = [];
  for (const declared of ir.classes) {
    if (declared.kind !== "bucket" || declared.abstract === true) continue;
    const stem = (declared.file.split("/").pop() ?? declared.file).replace(/\.bucket\.ts$/, "");
    rows.push({
      key: `${declared.module}.${snakeCase(stem)}`,
      class: declared.name,
      public: declared.options["visibility"] === "public",
    });
  }
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  return rows.sort((left, right) => (left.key < right.key ? -1 : left.key > right.key ? 1 : 0));
}
