/**
 * Stackra file contract:
 * Purpose: `RequirementDefinition`, one requirement of the catalogue: its id, the stores it applies to, its texts in
 *          every locale, the guided steps, the documents needed, the typical wait, how it is checked, what it depends
 *          on and whether publishing waits on it.
 * Boundary: type only; data from the catalogue packs and the dashboard settings, validated by
 *           `REQUIREMENT_DEFINITION_SCHEMA`. The engine names no store policy and no country: every answer here is
 *           data.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("requirements are configuration (market packs, dashboard-editable), not code").
 */
import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import type { LocalizedText } from "@stackra/contracts";
import type { RequirementCheck } from "#contracts/types/requirement-check.type";
import type { RequirementStep } from "#contracts/types/requirement-step.type";

/**
 * One catalogue entry.
 *
 * @example
 * catalogue.requirements.find((definition) => definition.id === "duns_number");
 */
export type RequirementDefinition = {
  /** The stable id, snake_case (`duns_number`); progress rows and the audit trail point at it. */
  readonly id: string;
  /** The stores whose checklist lists it; a shared requirement (the D-U-N-S number) lists both. */
  readonly stores: readonly RequirementStore[];
  /** The requirement in a few words. */
  readonly title: LocalizedText;
  /** Why it is needed and what done looks like. */
  readonly description: LocalizedText;
  /** The guided steps, in order. */
  readonly steps: readonly RequirementStep[];
  /** The documents the member needs at hand. */
  readonly documents: readonly LocalizedText[];
  /** How long the store or provider usually takes, in days; null when nothing outside the member waits. */
  readonly typicalWait: { readonly minDays: number; readonly maxDays: number } | null;
  /** How it is proven done. */
  readonly check: RequirementCheck;
  /** Ids of the requirements that must be done before this one can start. */
  readonly dependsOn: readonly string[];
  /** Whether the publishing gate waits on it; a dashboard setting may make a required item optional. */
  readonly required: boolean;
  /** Sort key within a checklist, ascending. */
  readonly order: number;
};
