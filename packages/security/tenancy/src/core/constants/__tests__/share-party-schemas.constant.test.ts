/**
 * Stackra file contract:
 * Purpose: unit tests of the shipped schemas of the `ShareParty` JSON fields: `SHARED_RECORD_REF_SCHEMA` takes a kind
 *          and a public id of any prefix and refuses anything else, and `SHARE_ITEM_TERMS_SCHEMA` takes `RevokedCopy`'s
 *          codes and a boolean only.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0343 (decisions 1, 3 and 5); ADR 0294 (decision 26); ADR 0135.
 */
import { describe, expect, it } from "@stackra/testing";

import { SHARE_ITEM_TERMS_SCHEMA } from "#core/constants/share-item-terms-schema.constant";
import { SHARED_RECORD_REF_SCHEMA } from "#core/constants/shared-record-ref-schema.constant";

const ID = "mat_01j9z3k4m5n6p7q8r9s0t1v2w3";

describe("SHARED_RECORD_REF_SCHEMA", () => {
  it("takes a kind and a public id of any prefix", () => {
    expect(SHARED_RECORD_REF_SCHEMA.parse({ kind: "matters.matter", id: ID })).toEqual({
      kind: "matters.matter",
      id: ID,
    });
  });

  it("refuses an empty kind, an id that is not a public id, and a missing field", () => {
    expect(SHARED_RECORD_REF_SCHEMA.safeParse({ kind: "", id: ID }).success).toBe(false);
    expect(SHARED_RECORD_REF_SCHEMA.safeParse({ kind: "document", id: "42" }).success).toBe(false);
    expect(SHARED_RECORD_REF_SCHEMA.safeParse({ kind: "document" }).success).toBe(false);
  });
});

describe("SHARE_ITEM_TERMS_SCHEMA", () => {
  it("takes RevokedCopy's codes and whether the receiver may edit", () => {
    const terms = { onRevoke: "delete", receiverWritable: false };
    expect(SHARE_ITEM_TERMS_SCHEMA.parse(terms)).toEqual(terms);
  });

  it("refuses an unknown revocation code or a writable flag that is not a boolean", () => {
    const unknown = { onRevoke: "archive", receiverWritable: true };
    const flag = { onRevoke: "keep", receiverWritable: "yes" };
    expect(SHARE_ITEM_TERMS_SCHEMA.safeParse(unknown).success).toBe(false);
    expect(SHARE_ITEM_TERMS_SCHEMA.safeParse(flag).success).toBe(false);
  });
});
