/**
 * Stackra file contract:
 * Purpose: `checkMemberFiles(member)`, the required-files and manifest-hygiene findings of one member: README, AGENTS (with a
 *          PII section), CHANGELOG and LICENSE, the licence by tier, a description, and a library's sideEffects,
 *          exports, repository and publishConfig. In a product repository whose root has no LICENSE (an app made by
 *          `stackra create --license UNLICENSED`), an UNLICENSED member needs none either: there is no licence text
 *          to copy, and `stackra new package` follows the app's choice (R3 of the 0.34.0 CLI test matrix).
 * Boundary: pure: the caller passes the top-level entry names and the texts it read.
 * Runtime: node
 * Governing contract: ADR 0195 (decision 7); ADR 0177 (amendment 2026-10-21); ADR 0025; ADR 0453 (the registry);
 *                     ADR 0461 (no Pro member here); ADR 0199 (amendment of 2026-11-27: the npmjs initializer).
 */
import { checkExports } from "#node/functions/check-exports.function";
import { npmMetadataFor } from "#node/functions/npm-metadata-for.function";
import { tierFor } from "#node/functions/tier-for.function";
import type { PackageManifest } from "#node/types/package-manifest.type";

/**
 * The file findings of one member.
 *
 * @param member - `dir`, `pkg`, the top-level entry names `files`, the AGENTS.md and LICENSE texts, and the root licence.
 * @example
 * checkMemberFiles({ dir, pkg, files: ["README.md"], agents: undefined, licenseText: undefined, rootLicense });
 */
export function checkMemberFiles(member: {
  readonly dir: string;
  readonly pkg: PackageManifest;
  readonly files: readonly string[];
  readonly agents?: string | undefined;
  readonly licenseText?: string | undefined;
  readonly rootLicense?: string | undefined;
  /** False in a product repository: the licence and publish rules are the Stackra repository's own (ADR 0453). */
  readonly stackra?: boolean | undefined;
}): string[] {
  const { dir, pkg, files, agents, licenseText, rootLicense, stackra = true } = member;
  const out: string[] = [];
  // ADR 0195 decision 7: @stackra/* is MIT with a LICENSE; @figentra/* apps and services are UNLICENSED with none.
  // A docs package (ADR 0514 decision 10) is a product's own content, licensed like its apps.
  // A shell line under templates/ is an app by tier but published with core under MIT (ADR 0481, amended 2026-12-04).
  const line = dir.startsWith("templates/");
  const unlicensed =
    (["tier:app", "tier:service"].includes(tierFor(dir) ?? "") && !line) ||
    pkg.stackra?.kind === "docs";
  // A product repository with no root LICENSE is UNLICENSED as a whole; its UNLICENSED members have no licence text to
  // carry. Such a member may still keep a LICENSE (this is not "must not exist"), and a member of another licence, or
  // one in a repository whose root has a LICENSE, still needs its own.
  const noLicenceText = !stackra && rootLicense === undefined && pkg.license === "UNLICENSED";
  for (const f of [
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ...(unlicensed || noLicenceText ? [] : ["LICENSE"]),
  ])
    if (!files.includes(f)) out.push(`${f} missing`);
  if (files.includes("AGENTS.md") && !/^## PII/m.test(agents ?? ""))
    out.push('AGENTS.md has no "## PII" section');
  if (unlicensed && files.includes("LICENSE")) out.push("LICENSE must not exist (ADR 0195)");
  // An @figentra-oss/* member (a public SDK or widget inside a private product repository) carries its own open-source
  // LICENSE: the registry's @figentra-oss scope refuses the commercial licence (0005_figentra_oss.sql).
  const ownLicence = pkg.name?.startsWith("@figentra-oss/") === true;
  if (!unlicensed && !ownLicence && files.includes("LICENSE") && licenseText !== rootLicense)
    out.push("LICENSE differs from the root LICENSE");
  if (!pkg.description?.trim()) out.push("package.json has no description");
  if (!stackra) return out;
  const license = unlicensed ? "UNLICENSED" : "MIT";
  if (pkg.license !== license) out.push(`package.json license must be "${license}" (ADR 0195)`);
  if (tierFor(dir) === "tier:lib") {
    if (pkg.sideEffects !== false) out.push("package.json sideEffects must be false");
    out.push(...checkExports(pkg.exports));
    // ADR 0453: @stackra/* publishes to the Stackra registry, public, with provenance.
    // npm provenance rejects a package whose repository.url differs from the signing repository; an npmjs member
    // (`UNSCOPED_PACKAGES`) names the repository that signs its npmjs publish (`npmMetadataFor`, STA-2897).
    const url = npmMetadataFor(dir).repository.url;
    if (pkg.repository?.url !== url || !pkg.repository?.directory)
      out.push(
        `package.json repository must be { type: "git", url: "${url}", directory } (ADR 0177)`,
      );
    const pc = pkg.publishConfig ?? {};
    if (pc.access !== "public" || pc.provenance !== true || "registry" in pc)
      // ADR 0453: the release workflow's `registry` input is the one place the registry is set, never a member.
      out.push(
        'package.json publishConfig must be { "access": "public", "provenance": true } with no registry (ADR 0453)',
      );
  }
  return out;
}
