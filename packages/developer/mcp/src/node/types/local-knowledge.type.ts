/**
 * Stackra file contract:
 * Purpose: `LocalKnowledge`, what the local MCP's resources and prompts are made from: the repository root (where the
 *          committed manifests are read), the open agent documents of `@stackra/skills` (rules and skills), the
 *          names of the tools the server offers, so a recipe names only tools that exist, and gen's published refusal
 *          catalogue.
 * Boundary: type only; `serveLocalMcp` builds it once per request from its options.
 * Runtime: node
 * Governing contract: ADR 0282 (decisions 2, 5 and 6); STA-2919; STA-3294 question 8 (`refusals`).
 */
import type { AgentDocument } from "@stackra/skills";

import type { LocalRefusal } from "#node/types/local-refusal.type";

/** The inputs of the local resources and prompts. */
export type LocalKnowledge = {
  /** The repository root; manifests are read under it on every call, so they follow `stackra gen`. */
  readonly root: string;
  /** The layer-1 agent documents: rules and skills are served, other kinds are ignored. */
  readonly documents: readonly AgentDocument[];
  /** Every tool name the server lists, the proxied tools of the engine's local tools server aside. */
  readonly tools: ReadonlySet<string>;
  /** Gen's published refusal catalogue; absent or empty when the host passed none, and then nothing lists it. */
  readonly refusals?: readonly LocalRefusal[];
};
