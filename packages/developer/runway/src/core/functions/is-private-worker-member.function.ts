/**
 * Stackra file contract:
 * Purpose: `isPrivateWorkerMember(member)`, whether a Workers member is private behind the product's API gateway
 *          (STA-3827): every `services` member is, unless it says `public: true` (the escape hatch, with a
 *          `publicReason`). A private member keeps no public hostname: no Custom Domain, `workers.dev` off, Preview URLs
 *          off, no route; it is reached through the gateway or another Worker's service binding only. Web apps and the
 *          docs site serve browsers directly and are never private.
 * Boundary: pure; reads the parsed member.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09: no direct service call); STA-3827.
 */
import { DeployKind } from "#core/enums/deploy-kind.enum";

/**
 * Whether `member` is private.
 *
 * @example
 * isPrivateWorkerMember({ kind: "services", public: false }); // true
 * isPrivateWorkerMember({ kind: "web", public: false }); // false
 */
export function isPrivateWorkerMember(member: {
  readonly kind: string;
  readonly public?: boolean | undefined;
}): boolean {
  return member.kind === DeployKind.Services && member.public !== true;
}
