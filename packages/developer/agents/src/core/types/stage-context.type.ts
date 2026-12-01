/**
 * Stackra file contract:
 * Purpose: `StageContext`, what `checkStage` reads besides the spec: its folder's files, plan and tasks, the task
 *          types, the key scheme, the rule set, the template placeholders, the vague words and where warnings go.
 * Boundary: type only; every input is a value, so the check stays pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0502; ADR 0120; STA-1945; STA-2941.
 */
import type { KeyScheme } from "#core/types/key-scheme.type";
import type { SpecRules } from "#core/types/spec-rules.type";

/** The inputs of the stage rules. */
export type StageContext = {
  /** The file names in the spec folder. */
  readonly files?: readonly string[];

  /** tasks.md's text (`""` when absent). */
  readonly tasks?: string;

  /** plan.md's text (`""` when absent). */
  readonly plan?: string;

  /** The task types `.agents/routing.yaml` declares; an empty set accepts any route. */
  readonly known?: ReadonlySet<string>;

  /** The repository's issue keys. */
  readonly keys: KeyScheme;

  /** The rule set the specs are held to. */
  readonly rules: SpecRules;

  /** The spec and plan templates' placeholders (FR-28). */
  readonly marks?: ReadonlySet<string>;

  /** The vague words (FR-29). */
  readonly words?: readonly string[];

  /** Takes what only warns. */
  readonly warn?: (warning: string) => void;
};
