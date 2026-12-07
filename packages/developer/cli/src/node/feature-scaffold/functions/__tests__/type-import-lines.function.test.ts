/**
 * Stackra file contract:
 * Purpose: unit tests of `typeImportLines`: the `import type` lines of `json` and enum fields, packages apart from the
 *          module's own `#` imports, a source the file imports already merged into one sorted line (STA-3474).
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0305.
 */
import { describe, expect, it } from "@stackra/testing";

import { parseFields } from "#node/feature-scaffold/functions/parse-fields.function";
import { typeImportLines } from "#node/feature-scaffold/functions/type-import-lines.function";

describe(typeImportLines, () => {
  it("groups the type imports and merges a source the file has", () => {
    const fields = parseFields("title:string,details:json,status:enum(draft|sent)", {
      module: "orders",
      className: "Order",
      stem: "order",
    });

    expect(typeImportLines(fields, new Map([["@stackra/contracts", ["PublicId"]]]))).toEqual({
      packages: ['import type { Json, PublicId } from "@stackra/contracts";'],
      local: ['import type { OrderStatus } from "#modules/orders/enums/order-status.enum";'],
    });
  });

  it("is empty for fields of built-in types", () => {
    expect(typeImportLines(parseFields("title:string,count:int"))).toEqual({
      packages: [],
      local: [],
    });
  });
});
