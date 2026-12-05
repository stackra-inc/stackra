/**
 * Stackra file contract:
 * Purpose: `parseBrandYaml(text)`, an app's `brand.yaml` read and checked against `BRAND_YAML_SCHEMA`: the
 *          declaration, or one line per problem (`<key path>: <message>`), every problem reported at once.
 * Boundary: pure; reads no file. YAML that does not parse and a document that is not a mapping are one problem each.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D1).
 */
import { parse } from "yaml";

import type { BrandDeclaration } from "#contracts/types/brand-declaration.type";
import { BRAND_YAML_SCHEMA } from "#core/constants/brand-yaml-schema.constant";

/**
 * The declaration in `text`, or its problems.
 *
 * @example
 * const read = parseBrandYaml(readFileSync("assets/brand/brand.yaml", "utf8"));
 * if ("problems" in read) for (const line of read.problems) console.error(line);
 */
export function parseBrandYaml(
  text: string,
): { readonly declaration: BrandDeclaration } | { readonly problems: readonly string[] } {
  let value: unknown;
  try {
    value = parse(text);
  } catch (error) {
    return {
      problems: [`not YAML: ${error instanceof Error ? error.message.split("\n")[0] : ""}`],
    };
  }
  const parsed = BRAND_YAML_SCHEMA.safeParse(value);
  if (parsed.success) return { declaration: parsed.data as BrandDeclaration };
  return {
    problems: parsed.error.issues.map(
      (issue) => `${issue.path.length === 0 ? "(file)" : issue.path.join(".")}: ${issue.message}`,
    ),
  };
}
