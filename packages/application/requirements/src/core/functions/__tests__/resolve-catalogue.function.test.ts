/**
 * Stackra file contract:
 * Purpose: unit tests of `resolveCatalogue`: the shipped store pack resolves; a market overlay patches, adds and
 *          removes entries; the dashboard adjustments switch requirements off (and out of the dependencies) and make
 *          them optional; a missing Arabic text, an unknown dependency and a cycle are refused.
 * Boundary: test only; pure function, the bundled pack read from disk through its JSON import.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3735 ("requirements are configuration").
 */
import { describe, expect, it } from "@stackra/testing";

import base from "../../../../assets/data/requirements/stores.json" with { type: "json" };
import { CatalogueInvalidError } from "#core/errors/catalogue-invalid.error";
import { resolveCatalogue } from "#core/functions/resolve-catalogue.function";

const none = { disabled: [], optional: [] };

describe("resolveCatalogue", () => {
  it("resolves the shipped store pack, sorted by order, every text in English and Arabic", () => {
    const catalogue = resolveCatalogue(base, null, none);
    expect(catalogue.version).toBe("2026-12-08");
    expect(catalogue.requirements.map((definition) => definition.id)).toContain("duns_number");
    const orders = catalogue.requirements.map((definition) => definition.order);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
    for (const definition of catalogue.requirements) {
      expect(definition.title["en"]).toBeTruthy();
      expect(definition.title["ar"]).toBeTruthy();
    }
  });

  it("applies a market overlay's patches: merge, add and remove, and names it in the version", () => {
    const added = { ...base.requirements[0], id: "local_licence", dependsOn: [], order: 5 };
    const catalogue = resolveCatalogue(
      base,
      {
        market: "xx",
        version: "1",
        patches: [
          { id: "duns_number", typicalWait: { minDays: 3, maxDays: 30 } },
          { id: "age_rating", removed: true },
          added,
        ],
      },
      none,
    );
    expect(catalogue.version).toBe("2026-12-08+xx.1");
    const byId = new Map(catalogue.requirements.map((definition) => [definition.id, definition]));
    expect(byId.get("duns_number")?.typicalWait).toEqual({ minDays: 3, maxDays: 30 });
    expect(byId.has("age_rating")).toBe(false);
    expect(byId.get("local_licence")?.order).toBe(5);
  });

  it("switches a requirement off everywhere, dependencies included, and makes another optional", () => {
    const catalogue = resolveCatalogue(base, null, {
      disabled: ["duns_number"],
      optional: ["distinctness_answers"],
    });
    const byId = new Map(catalogue.requirements.map((definition) => [definition.id, definition]));
    expect(byId.has("duns_number")).toBe(false);
    expect(byId.get("apple_org_enrolment")?.dependsOn).toEqual([]);
    expect(byId.get("distinctness_answers")?.required).toBe(false);
  });

  it("refuses a text without Arabic", () => {
    const broken = structuredClone(base) as { requirements: { title: Record<string, string> }[] };
    const first = broken.requirements[0];
    if (first !== undefined) first.title = { en: "Only English" };
    expect(() => resolveCatalogue(broken, null, none)).toThrow(CatalogueInvalidError);
  });

  it("refuses an unknown dependency and a cycle", () => {
    const unknown = resolveCatalogueError({ id: "duns_number", dependsOn: ["nope"] });
    expect(unknown.problems).toContain("duns_number: depends on unknown nope");
    const cycle = resolveCatalogueError({ id: "duns_number", dependsOn: ["apple_org_enrolment"] });
    expect(cycle.problems.some((line) => line.startsWith("dependency cycle:"))).toBe(true);
  });

  it("refuses an overlay of the wrong shape", () => {
    expect(() => resolveCatalogue(base, { market: "xx" }, none)).toThrow(CatalogueInvalidError);
  });
});

/** The refusal of the base pack with one patch applied through an overlay. */
function resolveCatalogueError(patch: { id: string; dependsOn: string[] }): CatalogueInvalidError {
  try {
    resolveCatalogue(base, { market: "t", version: "1", patches: [patch] }, none);
  } catch (error) {
    if (error instanceof CatalogueInvalidError) return error;
    throw error;
  }
  throw new Error("expected a refusal");
}
