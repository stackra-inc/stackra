/**
 * Stackra file contract:
 * Purpose: `duplicateExportFindings(root, allowed?, pending?, kind?)`, the duplicate-export findings of `pnpm validate`
 *          (stackra-224): one per exported name declared in two packages that neither list exempts, plus one per
 *          `PENDING` entry whose duplicate is gone, so that list only shrinks (rule-gap N-6) (moved from
 *          `tools/scripts/duplicate-exports.mjs`). The `ALLOWED` and `PENDING` lists name the core repository's own
 *          packages, so in an app (`kind` `app`) neither list applies: the app's own packages are compared with no
 *          exemption, no stale-`PENDING` finding is raised, and the advice names no core file (STA-3462, R4).
 * Boundary: reads the workspace sources; writes nothing.
 * Runtime: node
 * Governing contract: ADR 0305 (one declaration per file, one home per concept); stackra-224 (STA-1382); STA-3462.
 */
import { ALLOWED } from "#node/duplicate-exports/constants/allowed.constant";
import { PENDING } from "#node/duplicate-exports/constants/pending.constant";
import { duplicateExports } from "#node/duplicate-exports/functions/duplicate-exports.function";
import { sorted } from "#node/functions/sorted.function";
import type { CheckoutKind } from "#node/types/checkout-kind.type";
import type { DirFinding } from "#node/types/dir-finding.type";

/** Where the core repository records an intended copy; an app has no such list. */
const CORE_ADVICE =
  "give it one home and import it (helpers go to @stackra/support), or add it to ALLOWED in " +
  "packages/developer/cli/src/node/duplicate-exports/constants/allowed.constant.ts with the reason";

/** The advice in an app: one home per concept, with no core list to add it to. */
const APP_ADVICE = "give it one home and import it from there";

/**
 * The findings of the workspace at `root`.
 *
 * @param root - the workspace root.
 * @param allowed - the intended copies; `ALLOWED` by default, tests pass their own. Ignored in an app.
 * @param pending - the copies another batch removes; `PENDING` by default. Ignored in an app.
 * @param kind - `core` (the default) or `app`, from `checkoutKind(root)`.
 * @example
 * duplicateExportFindings(root); // [] when every duplicate is exempt
 * duplicateExportFindings(appRoot, {}, {}, "app"); // only the app's own duplicates
 */
export function duplicateExportFindings(
  root: string,
  allowed: Readonly<Record<string, string>> = ALLOWED,
  pending: Readonly<Record<string, string>> = PENDING,
  kind: CheckoutKind = "core",
): DirFinding[] {
  // The two lists are the core repository's records: in an app they would exempt or flag names it never had.
  const exempt = kind === "core" ? { ...allowed, ...pending } : {};
  const ratchet = kind === "core" ? pending : {};
  const advice = kind === "core" ? CORE_ADVICE : APP_ADVICE;
  const duplicates = duplicateExports(root);
  const copies = [...duplicates]
    .filter(([exported]) => !Object.hasOwn(exempt, exported))
    .map(([exported, rows]) => ({
      dir: rows[0]?.file.split(/[/\\]src[/\\]/)[0] ?? "",
      text: `exported name ${exported} is declared in ${rows.map((row) => `${row.name} (${row.file})`).join(", ")}: ${advice}`,
    }));
  // PENDING is a ratchet that only shrinks: an entry whose duplicate is gone must leave the list (rule-gap N-6).
  const stale = sorted(Object.keys(ratchet).filter((name) => !duplicates.has(name))).map(
    (name) => ({
      dir: "packages/developer/cli",
      text: `PENDING name ${name} is no longer declared in two packages: delete it from PENDING in pending.constant.ts`,
    }),
  );
  return [...copies, ...stale];
}
