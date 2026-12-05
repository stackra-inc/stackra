/**
 * Stackra file contract:
 * Purpose: `declaredFile(declaration, role)`, the `assets/brand/`-relative file a source role reads in this
 *          declaration: the first of `SOURCE_ROLES[role]`'s keys that is set, or `undefined` (nothing declared, or the
 *          colours).
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D2).
 */
import type { BrandDeclaration } from "#contracts/types/brand-declaration.type";
import type { SourceRole } from "#contracts/types/source-role.type";
import { SOURCE_ROLES } from "#core/constants/source-roles.constant";

/** The value at a dotted key (`logo.light`), when it is a string. */
function at(value: unknown, key: string): string | undefined {
  const found = key
    .split(".")
    .reduce<unknown>(
      (node, part) =>
        typeof node === "object" && node !== null
          ? (node as Record<string, unknown>)[part]
          : undefined,
      value,
    );
  return typeof found === "string" ? found : undefined;
}

/**
 * The file `role` reads.
 *
 * @example
 * declaredFile({ mark: "mark.svg", … }, "markMono"); // "mark.svg" (no markMono declared)
 */
export function declaredFile(declaration: BrandDeclaration, role: SourceRole): string | undefined {
  for (const key of SOURCE_ROLES[role]) {
    const file = at(declaration, key);
    if (file !== undefined) return file;
  }
  return undefined;
}
