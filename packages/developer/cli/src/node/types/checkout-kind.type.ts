/**
 * Stackra file contract:
 * Purpose: `CheckoutKind`, which kind of workspace a repository check runs in: `core`, the Stackra core repository
 *          (the one whose members build `@stackra/cli`), or `app`, a workspace made by `stackra create`. The core
 *          repository's own rules (the duplicate-export lists, the architecture map, the skill-licence record) only
 *          make sense in `core`; an app runs the parts that fit it and skips the rest with a note.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-2872 (the core repository's checks leave an app); STA-3462 (R4: core-only checks in an app).
 */

/** The kind of workspace a repository check runs in. */
export type CheckoutKind = "core" | "app";
