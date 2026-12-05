/**
 * Stackra file contract:
 * Purpose: `SOURCE_ROLES`, how each source role resolves through `brand.yaml`: the declaration keys tried in order
 *          (an override first, then what it falls back to), so `markMono` falls back to `mark` and `logoDark` to
 *          `logo.light`, and a composed slot inherits the placeholder state of what it is composed from.
 * Boundary: data only; each key is a dotted path into `BrandDeclaration`. `colors` resolves to `brand.yaml` itself.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D2).
 */
import type { SourceRole } from "#contracts/types/source-role.type";

/** Declaration keys per role, first present wins. */
export const SOURCE_ROLES: Readonly<Record<SourceRole, readonly string[]>> = Object.freeze({
  mark: ["mark"],
  markMono: ["markMono", "mark"],
  logo: ["logo.light"],
  logoDark: ["logo.dark", "logo.light"],
  appIcon: ["overrides.appIcon", "mark"],
  splash: ["overrides.splash", "mark"],
  social: ["overrides.social", "logo.light"],
  iconComposer: ["overrides.iosIconComposer"],
  colors: [],
});
