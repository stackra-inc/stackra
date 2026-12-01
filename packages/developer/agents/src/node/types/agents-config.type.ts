/**
 * Stackra file contract:
 * Purpose: `AgentsConfig`, `.agents/agents.yaml` resolved for the gate and the trace: the key scheme, the rule set and
 *          the specs and bug folders, plus the task types of `.agents/routing.yaml`, the spec and plan templates'
 *          placeholders and the vague words of `.agents/quality-words.yaml`.
 * Boundary: type only; `loadAgentsConfig` builds it.
 * Runtime: node
 * Governing contract: ADR 0502; ADR 0120; STA-2941.
 */
import type { KeyScheme } from "#core/types/key-scheme.type";
import type { SpecRules } from "#core/types/spec-rules.type";

/** The resolved configuration. */
export type AgentsConfig = {
  /** The issue keys of branches, spec folders and `Refs:` trailers. */
  readonly keys: KeyScheme;

  /** The rule set the specs are held to. */
  readonly rules: SpecRules;

  /** The specs folder, repository-relative (`.agents/specs`). */
  readonly specsDir: string;

  /** The bug lane's folder (`.agents/specs/bugs`). */
  readonly bugsDir: string;

  /** The task types `.agents/routing.yaml` declares. */
  readonly known: ReadonlySet<string>;

  /** The spec and plan templates' placeholders (FR-28). */
  readonly marks: ReadonlySet<string>;

  /** The vague words (FR-29). */
  readonly words: readonly string[];
};
