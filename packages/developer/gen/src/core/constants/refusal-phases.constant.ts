/**
 * Stackra file contract:
 * Purpose: `REFUSAL_PHASES`, the phases of a gen run in the order a run meets them, each with the heading and the one
 *          sentence the generated docs page prints above that phase's codes.
 * Boundary: data only. Every `RefusalPhase` has exactly one row (the `satisfies` clause holds the keys equal to the
 *           union), and the row order is the page order.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 22); STA-3294 question 8 (the published refusal catalogue).
 */
import type { RefusalPhase } from "#core/types/refusal-phase.type";

/** The phases in run order, with the docs page heading and lead sentence of each. */
export const REFUSAL_PHASES = {
  discover: {
    title: "Discovery",
    about: "Gen reads the member's source and stops on a declaration it cannot read statically.",
  },
  manifest: {
    title: "Identities and the manifest",
    about:
      "Gen derives identities and compares them with the committed manifest, which is append-only.",
  },
  check: {
    title: "Programming-model checks",
    about: "Gen holds models, actions, endpoints and data to the programming model's rules.",
  },
  migrations: {
    title: "Migrations",
    about: "Gen checks the migration lock, the order of the migrations and the SQL they run.",
  },
  emit: {
    title: "Generated files",
    about:
      "Gen writes clients, wiring, settings, i18n and app config, and stops when an input is missing.",
  },
  docs: {
    title: "Docs site",
    about: "Gen renders a docs member's site and stops on a page, link or config it cannot place.",
  },
  host: {
    title: "Host app and runway",
    about: "Gen assembles the host app from the root runway, its routes and its runtime resources.",
  },
} as const satisfies Record<RefusalPhase, { readonly title: string; readonly about: string }>;
