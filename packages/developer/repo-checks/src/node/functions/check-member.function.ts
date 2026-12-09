/**
 * Stackra file contract:
 * Purpose: `checkMember(member)`, the manifest findings of one member: its name by placement, catalog-only versions,
 *          forbidden dependencies, telemetry vendor SDKs only in their driver packages (Stackra repository only: the
 *          homes are its member directories), no `@stackra-pro/*` dependency at all, no HeroUI Pro anywhere, one tier
 *          tag matching its directory and a @stackra/typescript-config preset; a `"kind": "docs"` member only its place,
 *          the repository's `docs/` (ADR 0514).
 * Boundary: pure: the caller passes the parsed package.json, turbo.jsonc and tsconfig.json (undefined when absent).
 * Runtime: node
 * Governing contract: ADR 0011; ADR 0514 (decision 10); ADR 0019; ADR 0310; ADR 0461 (decision 3); ADR 0469; ADR 0003 (tiers);
 *                     ADR 0020 and ADR 0147 (vendor SDKs, STA-3950).
 */
import { DEPENDENCY_FIELDS } from "#node/constants/dependency-fields.constant";
import { FORBIDDEN_DEPENDENCIES } from "#node/constants/forbidden-dependencies.constant";
import { PRO_DEPENDENCIES } from "#node/constants/pro-dependencies.constant";
import { PRO_SCOPE } from "#node/constants/pro-scope.constant";
import { VENDOR_SDK_HOMES } from "#node/constants/vendor-sdk-homes.constant";
import { expectedName } from "#node/functions/expected-name.function";
import { tierFor } from "#node/functions/tier-for.function";
import type { PackageManifest } from "#node/types/package-manifest.type";

/**
 * The manifest findings of one member; the parsed files are passed in, so the rules are testable without the disk.
 *
 * @param member - `dir` (repository-relative, "" for the root), `pkg`, and `turbo`/`tsconfig` when present.
 * @example
 * checkMember({ dir: "packages/data/storage", pkg, turbo, tsconfig }); // []
 */
export function checkMember(member: {
  readonly dir: string;
  readonly pkg: PackageManifest;
  readonly turbo?:
    | { readonly extends?: string | readonly string[]; readonly tags?: readonly string[] }
    | undefined;
  readonly tsconfig?: { readonly extends?: string | readonly string[] } | undefined;
  /** False in a product repository, whose members carry the product's names (ADR 0349). */
  readonly stackra?: boolean | undefined;
}): string[] {
  const { dir, pkg, turbo, tsconfig, stackra = true } = member;
  const out: string[] = [];
  const want = stackra ? expectedName(dir) : undefined;
  if (want && pkg.name !== want) out.push(`package name ${pkg.name} must be ${want}`);

  for (const field of DEPENDENCY_FIELDS) {
    for (const [dep, version] of Object.entries(pkg[field] ?? {})) {
      if (FORBIDDEN_DEPENDENCIES.includes(dep))
        out.push(`${field}.${dep} is a forbidden dependency`);
      // ADR 0020 and 0147: a telemetry vendor SDK lives only in its driver package. The homes are this repository's
      // member directories, so a product repository (`stackra: false`) is not held to them.
      for (const [pattern, homes] of stackra ? Object.entries(VENDOR_SDK_HOMES) : []) {
        const matches = pattern.endsWith("*")
          ? dep.startsWith(pattern.slice(0, -1))
          : dep === pattern;
        if (matches && !homes.includes(dir))
          out.push(
            `${field}.${dep} is a vendor SDK: only ${homes.join(", ")} may depend on it; go through the port (ADR 0020, ADR 0147)`,
          );
      }
      const isApp = dir.startsWith("apps/");
      if (dep.startsWith(PRO_SCOPE))
        out.push(
          `${field}.${dep} is a Pro package: it lives in figentra/stackra-pro, and no member here may depend on it (ADR 0461)`,
        );
      if (PRO_DEPENDENCIES.includes(dep))
        out.push(`${field}.${dep} is HeroUI Pro: no member here may depend on it (ADR 0469)`);
      if (version === "catalog:uniwind-pro" && !isApp)
        out.push(
          `${field}.${dep} is Uniwind Pro: only apps may use catalog:uniwind-pro (ADR 0310)`,
        );
      // peerDependencies state a compatible range for consumers; they cannot name a catalog.
      if (field === "peerDependencies") continue;
      // A service pins encore.dev literally; `checkEncoreService` holds it to the catalog's version (ADR 0091).
      if (dep === "encore.dev" && field === "dependencies" && tierFor(dir) === "tier:service")
        continue;
      if (!version.startsWith("catalog:") && !version.startsWith("workspace:"))
        out.push(
          `${field}.${dep} = "${version}" — add it to a catalog in pnpm-workspace.yaml and use catalog:<name>`,
        );
    }
  }

  // ADR 0514 decision 10: a docs package is content only, at the repository's docs/, with no tier, turbo or tsconfig.
  if (pkg.stackra?.kind === "docs") {
    if (dir !== "docs") out.push(`a docs package lives at docs/, not ${dir}/ (ADR 0514)`);
    return out;
  }
  const tier = tierFor(dir);
  if (tier === null) return out;
  if (tier === "unknown")
    out.push("not under apps/*, packages/<category>/<name>, services/*, templates/* or workers/*");
  if (!turbo) out.push("turbo.jsonc missing");
  else {
    if (!turbo.extends?.includes("//")) out.push('turbo.jsonc does not extend "//"');
    const tags = (turbo.tags ?? []).filter((t) => t.startsWith("tier:"));
    if (tags.length !== 1 || tags[0] !== tier)
      out.push(`turbo.jsonc tier tags ${JSON.stringify(tags)} — expected exactly ["${tier}"]`);
  }
  // The preset package extends its own files by relative path; it cannot depend on itself.
  if (tsconfig && dir !== "packages/tooling/typescript") {
    const presets = [tsconfig.extends].flat();
    if (!presets.every((p) => String(p ?? "").startsWith("@stackra/typescript-config/")))
      out.push("tsconfig.json must extend @stackra/typescript-config/<preset>");
  }
  return out;
}
