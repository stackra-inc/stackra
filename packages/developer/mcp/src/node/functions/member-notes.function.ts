/**
 * Stackra file contract:
 * Purpose: `memberNotes(member, packages, alias)`, what the member still needs for the files a generator writes: each
 *          package the files import that its `package.json` does not declare (gen would refuse the generated wiring
 *          with `generated_dependency_missing`, and the type-check would fail), and the `#modules/*` import alias
 *          when the files use it and the member lacks it.
 * Boundary: pure; the notes are advice in the result and never block a write: a generator never edits an existing
 *           file such as `package.json`.
 * Runtime: node
 * Governing contract: ADR 0233 (the member's `#` aliases); STA-3294 question 7.
 */
import type { GeneratorMember } from "#node/types/generator-member.type";

/**
 * The notes, one sentence each.
 *
 * @param member - the resolved member.
 * @param packages - the packages the generated files import.
 * @param alias - true when the files import through `#modules/*`.
 * @example
 * memberNotes(member, ["@stackra/iam"], true); // ["services/example/package.json does not declare @stackra/iam; …"]
 */
export function memberNotes(
  member: GeneratorMember,
  packages: readonly string[],
  alias: boolean,
): string[] {
  const missing = packages.filter((name) => !member.dependencies.has(name));
  return [
    ...(missing.length === 0
      ? []
      : [
          `${member.path}/package.json does not declare ${missing.join(", ")}; add ${missing.length === 1 ? "it" : "them"} ` +
            "to dependencies (catalog:stackra in an app), then install.",
        ]),
    ...(alias && !member.aliases.has("#modules/*")
      ? [
          `${member.path}/package.json has no "#modules/*" import alias; add it (and its tsconfig path), as ` +
            "`stackra new service` writes it.",
        ]
      : []),
  ];
}
