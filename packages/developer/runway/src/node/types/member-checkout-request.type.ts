/**
 * Stackra file contract:
 * Purpose: `MemberCheckoutRequest`, one checkout of an `app:mobile` member of the product repository for an EAS build:
 *          the repository, the member's folder as the root runway names it (`apps/field`), the folder it is packed
 *          into, and the command runner.
 * Boundary: type only; `checkoutMember` takes it.
 * Runtime: node
 * Governing contract: ADR 0439 (decision 2); STA-3665 (members built by `stackra build --product`).
 */
import type { CommandRunner } from "#node/types/command-runner.type";

/** A member checkout. */
export type MemberCheckoutRequest = {
  /** The product repository's root folder. */
  readonly repository: string;
  /** The member's folder from the repository root, `apps/<name>` (the root runway's `mobile.<app>.member`). */
  readonly member: string;
  /** The folder the member is unpacked into; it must be absent or empty. */
  readonly into: string;
  /** The command runner; `runProgram` when absent. */
  readonly run?: CommandRunner;
};
