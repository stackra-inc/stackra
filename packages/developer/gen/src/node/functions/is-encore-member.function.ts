/**
 * Stackra file contract:
 * Purpose: `isEncoreMember(folder)`, whether a folder is a Stackra service member that gen turns into service runtime
 *          services: it has a `stackra.config.ts`, no authored `src/main.ts` (a v2 service is no runtime service yet,
 *          STA-344) and its layout is a service. Shared by `encoreHostMembers` (the members of an existing app) and
 *          `probeOwnership` (the app's services in declared order, which pick the probe routes' owner).
 * Boundary: reads only (`readMemberFacts`: package.json and `stackra.config.ts`, never run). A folder whose
 *           package.json has no name is no member, so it answers false instead of throwing.
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-11-30: a member of an existing app; amendment of 2026-12-05: the
 *                     probe routes); ADR 0294 (decision 20: the member layout); STA-2932; STA-3274.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

import { readMemberFacts } from "#node/functions/read-member-facts.function";

/**
 * Whether `folder` is a Stackra service member that gen writes runtime services for.
 *
 * @param folder - an absolute member folder (one holding a package.json).
 * @example
 * isEncoreMember("/repo/services/sales"); // true for a `defineService` member without src/main.ts
 */
export function isEncoreMember(folder: string): boolean {
  if (!existsSync(join(folder, "stackra.config.ts"))) return false;
  if (existsSync(join(folder, "src", "main.ts"))) return false;
  try {
    return readMemberFacts(folder).layout === "service";
  } catch {
    // A package.json without a name is no member.
    return false;
  }
}
