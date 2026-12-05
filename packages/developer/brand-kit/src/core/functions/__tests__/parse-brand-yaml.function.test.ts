/**
 * Stackra file contract:
 * Purpose: unit tests of `parseBrandYaml` and `BRAND_YAML_SCHEMA`: the template's declaration passes; every rule
 *          refuses with its key path (a missing must-have, a bad colour, low contrast, a family twice, a long short
 *          name, an unknown key, a `..` path, YAML that does not parse); and the shipped `schema/brand.json` is a byte
 *          copy of `tools/schemas/brand.schema.json` that says what the zod says once annotations are dropped.
 * Boundary: test only; reads the two schema files.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (as amended: the app asset kit, decision D1).
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "@stackra/testing";
import { z } from "zod";

import { BRAND_YAML_SCHEMA } from "#core/constants/brand-yaml-schema.constant";
import { brandYaml } from "#core/functions/__tests__/brand-yaml.fixture";
import { parseBrandYaml } from "#core/functions/parse-brand-yaml.function";

/** The problems of `text`, or [] when it passes. */
const problems = (text: string) => {
  const read = parseBrandYaml(text);
  return "problems" in read ? read.problems : [];
};

describe("parseBrandYaml", () => {
  it("reads the template's declaration", () => {
    const read = parseBrandYaml(brandYaml(["repository", "email"]));
    expect("declaration" in read && read.declaration.targets).toEqual(["repository", "email"]);
  });

  it("refuses each broken rule with its key path", () => {
    expect(
      problems(
        "version: 1\nname: {en: A}\ncolors: {brand: '#000000', onBrand: '#FFFFFF'}\ntargets: []",
      ),
    ).toEqual(["mark: Invalid input: expected string, received undefined"]);
    expect(problems(brandYaml(["web"]).replace('"#1C1E21"', '"black"'))[0]).toMatch(
      /^colors\.brand: /,
    );
    expect(problems(brandYaml(["web"]).replace('"#E2E9F0"', '"#22252A"'))).toEqual([
      "colors.onBrand: colors.onBrand needs at least 3:1 contrast against colors.brand",
    ]);
    expect(problems(brandYaml(["web", "web"]))).toEqual(["targets: targets lists a family twice"]);
    expect(problems(brandYaml(["web"], "shortName: {en: Acme Platform Online}"))).toEqual([
      "shortName: shortName is at most 12 characters per locale",
    ]);
    expect(problems(brandYaml(["tv"]))[0]).toMatch(/^targets\.0: /);
    expect(problems(brandYaml(["web"], "favicon: x.svg"))[0]).toMatch(/^\(file\): /);
    expect(problems(brandYaml(["web"]).replace("mark: mark.svg", "mark: ../secret.svg"))).toEqual([
      "mark: Expected a path inside assets/brand/",
    ]);
    expect(problems("a: [")[0]).toMatch(/^not YAML: /);
    // Malformed values never crash a refinement; each is reported once, by its own key.
    expect(problems(brandYaml(["web"]).replace("targets: [web]", "targets: web"))).toEqual([
      "targets: Invalid input: expected array, received string",
    ]);
  });
});

/** Annotation keywords the canonical file carries and zod does not write. */
const ANNOTATIONS = new Set([
  "description",
  "examples",
  "default",
  "$comment",
  "title",
  "$id",
  "$schema",
]);

/** `node` without annotations, with `required` sorted and zod's always-true extras dropped. */
function normalise(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(normalise);
  if (typeof node !== "object" || node === null) return node;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node)) {
    if (ANNOTATIONS.has(key)) continue;
    // zod states a literal's type and a pattern's slash escaped; the canonical file states neither.
    if (key === "type" && ("const" in node || "enum" in node)) continue;
    out[key] = key === "required" && Array.isArray(value) ? [...value].sort() : normalise(value);
    if (key === "pattern" && typeof value === "string") out[key] = value.replaceAll("\\/", "/");
  }
  return out;
}

describe("schema/brand.json", () => {
  const shipped = readFileSync(new URL("../../../../schema/brand.json", import.meta.url), "utf8");
  const canonical = readFileSync(
    new URL("../../../../../../../tools/schemas/brand.schema.json", import.meta.url),
    "utf8",
  );

  it("is a byte copy of tools/schemas/brand.schema.json (cp the canonical file over it)", () => {
    expect(shipped).toBe(canonical);
  });

  it("states what BRAND_YAML_SCHEMA states, annotations aside", () => {
    const derived = z.toJSONSchema(BRAND_YAML_SCHEMA, { target: "draft-2020-12", io: "input" });
    expect(normalise(derived)).toEqual(normalise(JSON.parse(canonical)));
  });
});
