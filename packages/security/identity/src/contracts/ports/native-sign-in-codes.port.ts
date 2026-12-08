/**
 * Stackra file contract:
 * Purpose: the `NativeSignInCodes` port: where `NativeBffService` keeps the one-time codes that hand a verified
 *          Google, GitHub or other provider sign-in from the sign-in browser to the native app (STA-3684).
 * Boundary: an abstract class that is its own token. `claim` is atomic per hash: the first claim marks the code used
 *           and answers it with no `usedAt`; every later claim answers it with the first claim's `usedAt` (a replay,
 *           whose session the service ends). This package ships the memory driver (one process); a deployment with
 *           several instances binds a shared driver (Postgres, D1 or KV with a transaction).
 * Runtime: isomorphic
 * Governing contract: STA-3684; RFC 7636.
 */
import { Port } from "@stackra/contracts";

import type { NativeSignInCode } from "#contracts/types/native-sign-in-code.type";

/**
 * Keeps native sign-in codes.
 *
 * @example
 * await codes.put({ codeHash, challenge, session, expiresAt });
 * const claimed = await codes.claim(codeHash, new Date()); // first: no usedAt; later: the replay's usedAt
 */
export abstract class NativeSignInCodes extends Port {
  /** Type-only port key, so `DriverName<NativeSignInCodes>` narrows to this port's drivers. */
  declare readonly "~key": "identity.NativeSignInCodes";

  /** Stores a freshly minted code. */
  abstract put(code: NativeSignInCode): Promise<void>;

  /**
   * Claims the code with `codeHash` at `at`: `undefined` when there is none; otherwise the code, with `usedAt` unset on
   * the first claim and set to the first claim's time on every later one.
   */
  abstract claim(codeHash: string, at: Date): Promise<NativeSignInCode | undefined>;
}
