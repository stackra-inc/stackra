/**
 * Stackra file contract:
 * Purpose: `BuildMember`, one service member as the build-folder planner sees it: the runtime-folder member (its
 *          files and `imports` map) plus the production dependencies its package.json declares, as written.
 * Boundary: type only. The build folder pins packages from these declarations, not from an install, so an export needs
 *           no `node_modules` on the machine that runs it.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (gen is Runway's build step); loop 1 plan, step 10.
 */
import type { RuntimeMember } from "#core/types/runtime-member.type";

/** A runtime member with its declared production dependencies. */
export interface BuildMember extends RuntimeMember {
  /** The package.json `dependencies`, by package name, each version as written (`2.1.3`, `^2.1.0`, `workspace:*`). */
  readonly dependencies: Readonly<Record<string, string>>;
}
