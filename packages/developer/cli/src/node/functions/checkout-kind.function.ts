/**
 * Stackra file contract:
 * Purpose: `checkoutKind(root)`, whether the workspace at `root` is the Stackra core repository (`core`) or an app
 *          made by `stackra create` (`app`). It asks the same question the root help page asks before it lists the
 *          core repository's own checks (`isCoreRepository`: a member is `@stackra/cli`), so a check that is listed
 *          only in core also behaves as a core check only there.
 * Boundary: reads the workspace's manifests (`readDoctorWorkspace`); writes nothing. A workspace that cannot be read
 *           (a half-written manifest) counts as an app, so the core repository's rules never fire on a stranger's
 *           tree by accident.
 * Runtime: node
 * Governing contract: STA-2872 (the core repository's checks leave an app); STA-3462 (R4: core-only checks in an app).
 */
import { readDoctorWorkspace } from "#node/doctor/functions/read-doctor-workspace.function";
import { isCoreRepository } from "#node/front-door/functions/is-core-repository.function";
import type { CheckoutKind } from "#node/types/checkout-kind.type";

/**
 * The kind of workspace at `root`.
 *
 * @param root - the workspace root (`workspaceRoot(cwd)`).
 * @example
 * checkoutKind("/repo/stackra"); // "core"
 * checkoutKind("/work/acme"); // "app"
 */
export function checkoutKind(root: string): CheckoutKind {
  try {
    return isCoreRepository(readDoctorWorkspace(root)) ? "core" : "app";
  } catch {
    // An unreadable manifest must not turn the core repository's rules on: treat the tree as an app.
    return "app";
  }
}
