/**
 * Stackra file contract:
 * Purpose: `MemoryNativeSignInCodesDriver`, the in-process `NativeSignInCodes`: the codes in a map, claimed once.
 * Boundary: one process only, so a code minted on one instance cannot be exchanged on another; a deployment with
 *           several instances binds a shared driver. `claim` never awaits between the read and the write, so it is
 *           atomic. A lapsed code is dropped on the next `put` once it is a minute past its expiry.
 * Runtime: isomorphic
 * Governing contract: STA-3684.
 */
import { Driver } from "@stackra/container";

import { NativeSignInCodes } from "#contracts/ports/native-sign-in-codes.port";
import type { NativeSignInCode } from "#contracts/types/native-sign-in-code.type";

/** How long past its expiry a code is kept, so a late replay is still recognised and its session ended. */
const GRACE_MS = 60_000;

/**
 * Native sign-in codes in memory.
 *
 * @example
 * const codes = new MemoryNativeSignInCodesDriver();
 * await codes.put({ codeHash, challenge, session, expiresAt });
 */
export class MemoryNativeSignInCodesDriver extends Driver(NativeSignInCodes) {
  /** Code hash to its code. */
  private readonly codes = new Map<string, NativeSignInCode>();

  /** Stores `code`, after dropping the lapsed ones. */
  async put(code: NativeSignInCode): Promise<void> {
    const now = Date.now();
    for (const [hash, kept] of this.codes)
      if (kept.expiresAt.getTime() + GRACE_MS < now) this.codes.delete(hash);
    this.codes.set(code.codeHash, code);
  }

  /** Claims the code once; later claims answer the first claim's time. */
  async claim(codeHash: string, at: Date): Promise<NativeSignInCode | undefined> {
    const code = this.codes.get(codeHash);
    if (code === undefined) return undefined;
    if (code.usedAt === undefined) this.codes.set(codeHash, { ...code, usedAt: at });
    return code;
  }
}
