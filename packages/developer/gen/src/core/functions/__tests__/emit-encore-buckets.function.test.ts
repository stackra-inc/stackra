/**
 * Stackra file contract:
 * Purpose: unit tests of `emitEncoreBuckets` and `encoreBucketsOf`: each `.bucket.ts` class of a service is one Encore
 *          `Bucket` under the name the manifest records (derived `<member>-<module>-<name>`, or adopted), public only for
 *          a `"public"` visibility, never versioned; a service that declares `@stackra/filesystem` hands each bucket to
 *          `provideEncoreBuckets` under its key, as closures over the bucket's own methods, a private bucket's
 *          `publicUrl` throwing instead of calling Encore's; one without it only declares them; an abstract bucket, a
 *          service with none and a package get nothing.
 * Boundary: test only; runs on the billing IR fixture and the manifest built from it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0222; ADR 0465; ADR 0124; STA-2935.
 */
import { describe, expect, it } from "@stackra/testing";

import { buildManifest } from "#core/functions/build-manifest.function";
import { emitEncoreBuckets } from "#core/functions/emit-encore-buckets.function";
import { encoreBucketsOf } from "#core/functions/encore-buckets-of.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";
import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { LOYALTY_KIT_IR } from "#core/__tests__/fixtures/loyalty-kit-ir.fixture";

/** A bucket class of the billing module. */
function bucket(
  name: string,
  stem: string,
  options: Record<string, unknown>,
  abstract = false,
): DeclaredClass {
  return {
    name,
    kind: "bucket",
    module: "billing",
    file: `src/modules/billing/models/${stem}.bucket.ts`,
    importPath: `#modules/billing/models/${stem}.bucket`,
    options,
    deps: [],
    facets: [],
    methods: [],
    refusals: [],
    statics: {},
    traits: [],
    ...(abstract ? { abstract: true } : {}),
  };
}

/** The billing service with a private statements bucket, a public logos bucket and an abstract base. */
function billing(packages: readonly string[], encore?: MemberIR["encore"]): MemberIR {
  return {
    ...BILLING_IR,
    packages: [...(BILLING_IR.packages ?? []), ...packages],
    classes: [
      ...BILLING_IR.classes,
      bucket("StatementFilesBucket", "statement-files", { visibility: "private" }),
      bucket("LogosBucket", "logos", { visibility: "public" }),
      bucket("BaseBucket", "base", { visibility: "public" }, true),
    ],
    ...(encore === undefined ? {} : { encore }),
  };
}

/** The buckets file of `ir`, over the manifest built from it. */
function bucketsOf(ir: MemberIR): string | undefined {
  return emitEncoreBuckets(ir, buildManifest(ir).manifest)?.content;
}

describe("encoreBucketsOf", () => {
  it("lists each concrete bucket class by key, public only for the public visibility", () => {
    expect(encoreBucketsOf(billing([]))).toEqual([
      { key: "billing.logos", class: "LogosBucket", public: true },
      { key: "billing.statement_files", class: "StatementFilesBucket", public: false },
    ]);
    expect(
      encoreBucketsOf({
        ...billing([]),
        classes: [bucket("OddBucket", "odd", { visibility: { $ref: "x" } })],
      }),
    ).toEqual([{ key: "billing.odd", class: "OddBucket", public: false }]);
    expect(encoreBucketsOf(BILLING_IR)).toEqual([]);
    expect(encoreBucketsOf(LOYALTY_KIT_IR)).toEqual([]);
  });
});

describe("emitEncoreBuckets", () => {
  it("declares one Encore bucket per class under its derived name", () => {
    const ir = billing([]);
    const file = emitEncoreBuckets(ir, buildManifest(ir).manifest);
    expect(file?.path).toBe("stackra-encore/billing/buckets.ts");
    expect(file?.content).toContain(
      'export const logosBucket = new Bucket("billing-billing-logos", { public: true, versioned: false });',
    );
    expect(file?.content).toContain(
      'export const statementFilesBucket = new Bucket("billing-billing-statement-files", { public: false, versioned: false });',
    );
    expect(file?.content).not.toContain("BaseBucket");
  });

  it("only declares the buckets of a service without @stackra/filesystem", () => {
    const content = bucketsOf(billing([])) ?? "";
    expect(content).not.toContain("provideEncoreBuckets");
    expect(content).not.toContain("@stackra/filesystem/node");
  });

  it("hands each bucket to the encore_bucket disk, a private bucket's publicUrl throwing", () => {
    const content = bucketsOf(billing(["@stackra/filesystem"])) ?? "";
    expect(content).toContain('import { provideEncoreBuckets } from "@stackra/filesystem/node";');
    expect(content).toContain(
      "    upload: (name, data, options) => logosBucket.upload(name, Buffer.from(data), options),",
    );
    expect(content).toContain("    publicUrl: (name) => logosBucket.publicUrl(name),");
    expect(content).not.toContain("statementFilesBucket.publicUrl");
    expect(content).toContain(
      'throw new Error("the billing.statement_files bucket is private: read its files through a signed download URL");',
    );
    for (const call of ["download", "exists", "remove", "attrs"])
      expect(content).toContain(`    ${call}: (name) => statementFilesBucket.${call}(name),`);
    expect(content).toContain("    list: (query) => statementFilesBucket.list(query),");
    expect(content).toContain(
      "    signedUploadUrl: (name, options) => statementFilesBucket.signedUploadUrl(name, options),",
    );
  });

  it("uses a bucket name adopted from an existing app", () => {
    const content =
      bucketsOf(billing([], { buckets: { "billing.statement_files": "care-files" } })) ?? "";
    expect(content).toContain('new Bucket("care-files", { public: false, versioned: false })');
  });

  it("writes nothing for a service without buckets, nor for a package", () => {
    expect(bucketsOf(BILLING_IR)).toBeUndefined();
    expect(bucketsOf(LOYALTY_KIT_IR)).toBeUndefined();
  });
});
