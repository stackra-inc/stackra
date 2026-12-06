/**
 * Stackra file contract:
 * Purpose: `COMMAND_FITS`, the commands the root help page lists only in a workspace that uses what they act on: the
 *          mobile onboarding and the mobile build checks (`eas-preflight`, `app-native-deps`) with a mobile app,
 *          preview serve with web surfaces, smoke with a product's surfaces or apps, seed-pack with seed packs, and the
 *          search, settings, audit and operator commands with the package whose data they touch. Every other command
 *          fits every workspace.
 * Boundary: data only, keyed by the console name (`preview:serve`); a command still runs by name anywhere, and
 *           `stackra help --all` lists it.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (the front door); STA-2872 (the command list fits the workspace).
 */
import type { CommandFit } from "#node/front-door/types/command-fit.type";

/** The commands listed only where the workspace has their fit. */
export const COMMAND_FITS: Readonly<Record<string, CommandFit>> = {
  "mobile:onboard": "mobile",
  "eas-preflight": "mobile",
  "app-native-deps": "mobile",
  "preview:serve": "surfaces",
  smoke: "product",
  "seed-pack": "seed-packs",
  "search:reindex": "@stackra/search",
  "search:status": "@stackra/search",
  "settings:apply": "@stackra/settings",
  "settings:diff": "@stackra/settings",
  "audit:verify": "@stackra/audit",
  "ops:bootstrap-operator": "@stackra/iam",
};
