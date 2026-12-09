/**
 * Stackra file contract:
 * Purpose: `NoneAppApprovalChallengesDriver`, the `none` driver of `AppApprovalChallenges`
 *          (`identity.approvalChallenges: none`), for a product that offers no app approval: it fails closed. No
 *          challenge can be made and no device bound (both throw `AppApprovalRejectedError`); every read answers as
 *          for an unknown challenge or an unbound device, so each approval step the service checks is refused.
 * Boundary: holds nothing and calls nothing, so it runs on every runtime, Cloudflare Workers included, and a product
 *           needs no store and no copy of its own to switch the feature off. A product that offers app approval binds
 *           a durable driver instead; `memory` stays for tests, previews and `stackra dev`.
 * Runtime: isomorphic
 * Governing contract: STA-1304 (owner request 2026-10-27); ADR 0263 (ports and drivers); ADR 0542 (decision 5);
 *                     STA-3922.
 */
import { Driver } from "@stackra/container";
import type { PublicId } from "@stackra/contracts";

import { AppApprovalChallenges } from "#contracts/index";
import type { AppApprovalChallenge } from "#contracts/index";
import { AppApprovalRejectedError } from "#core/errors/app-approval-rejected.error";

/**
 * No app approval: nothing is stored, every step is refused.
 *
 * @example
 * // runway.yaml
 * config: { identity: { approvalChallenges: none } }
 */
export class NoneAppApprovalChallengesDriver extends Driver(AppApprovalChallenges) {
  /**
   * Refuses to store a challenge.
   *
   * @throws AppApprovalRejectedError always: this product offers no app approval.
   */
  async put(_challenge: AppApprovalChallenge): Promise<void> {
    throw AppApprovalRejectedError.create();
  }

  /** No challenge is ever known. */
  async get(_id: string): Promise<AppApprovalChallenge | undefined> {
    return undefined;
  }

  /** No QR token is ever known. */
  async byToken(_tokenHash: string): Promise<AppApprovalChallenge | undefined> {
    return undefined;
  }

  /** No challenge is ever pending. */
  async pending(_principal: PublicId<"usr">, _now: Date): Promise<readonly AppApprovalChallenge[]> {
    return [];
  }

  /** Nothing was ever created. */
  async countSince(
    _filter: { readonly device?: string; readonly target?: string },
    _since: Date,
  ): Promise<number> {
    return 0;
  }

  /** Nothing is ever pending, so nothing expires. */
  async expire(_now: Date): Promise<number> {
    return 0;
  }

  /**
   * Refuses to bind a device.
   *
   * @throws AppApprovalRejectedError always: this product offers no app approval.
   */
  async bindDevice(_principal: PublicId<"usr">, _device: string): Promise<void> {
    throw AppApprovalRejectedError.create();
  }

  /** No device is ever bound. */
  async unbindDevice(_principal: PublicId<"usr">, _device: string): Promise<boolean> {
    return false;
  }

  /** No device is ever bound, so none may approve. */
  async isBound(_principal: PublicId<"usr">, _device: string): Promise<boolean> {
    return false;
  }
}
