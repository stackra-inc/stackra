/**
 * Stackra file contract:
 * Purpose: unit tests of `ensureScopeRoot` (STA-2829): a tree with no root gets one at `ScopeConfig.root` and the first
 *          declared level, added inside one scope session over the root's path; a root the tree already holds is
 *          answered by its stored id and never added again (a restart, a provisioned root); a configured root label
 *          and level are used as declared; no database bound adds nothing and answers `undefined`.
 * Boundary: test only; a container stand-in whose `Database` records each session's scope and whose
 *           `ScopeNodeService` is a recording stand-in, so no database runs. The service's own level and label rules
 *           are tested in `scope-node.service.test.ts`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0327 (decisions 2, 3 and 9); STA-2829.
 */
import type { Container } from "@stackra/container";
import type { ScopeRef } from "@stackra/contracts";
import { Database } from "@stackra/database";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { ScopeConfig } from "#config/scope.config";
import type { ScopeNodeDraft } from "#contracts/index";
import { ensureScopeRoot } from "#node/functions/ensure-scope-root.function";
import { ScopeNodeService } from "#node/services/scope-node.service";

/** The id the stand-in service gives a node it adds. */
const ADDED_ID = "scp_01j9z3k4m5n6p7q8r9s0t1v2w0";

/** The id of a root the tree already holds. */
const HELD_ID = "scp_01j9z3k4m5n6p7q8r9s0t1v2w9";

/** A scope configuration with `root` and `levels`, as an override would declare it. */
function configOf(root: string, levels: ScopeConfig["levels"]): ScopeConfig {
  return Object.assign(Object.create(ScopeConfig.prototype) as ScopeConfig, { root, levels });
}

/**
 * A container stand-in: a database that records each session's scope, and a node service holding `held` (no root
 * when undefined) that records each draft it adds.
 */
function containerOf(config: ScopeConfig, held?: { id: string; scopePath: string }) {
  const sessions: ScopeRef[] = [];
  const drafts: ScopeNodeDraft[] = [];
  let inSession = false;
  const database = {
    withScope: vi.fn(async (scope: ScopeRef, work: () => Promise<unknown>) => {
      sessions.push(scope);
      inSession = true;
      try {
        return await work();
      } finally {
        inSession = false;
      }
    }),
  };
  const nodes = {
    // row security: outside a session no node is visible
    findOne: vi.fn(async () => (inSession ? (held ?? null) : null)),
    add: vi.fn(async (draft: ScopeNodeDraft) => {
      if (!inSession) throw new Error("added outside a scope session");
      drafts.push(draft);
      return { id: ADDED_ID, scopePath: draft.label, level: draft.level, name: draft.name };
    }),
  };
  const bindings = new Map<unknown, unknown>([
    [Database, database],
    [ScopeConfig, config],
    [ScopeNodeService, nodes],
  ]);
  const container = {
    has: (token: unknown) => bindings.has(token),
    get: (token: unknown) => bindings.get(token),
  } as unknown as Pick<Container, "get" | "has">;
  return { container, sessions, drafts, bindings };
}

const DEFAULT_LEVELS = [
  { key: "platform", recursive: false },
  { key: "product", recursive: false },
];

describe(ensureScopeRoot, () => {
  it("adds the root at ScopeConfig.root and the first level inside a session over the root's path", async () => {
    const { container, sessions, drafts } = containerOf(configOf("platform", DEFAULT_LEVELS));
    expect(await ensureScopeRoot(container)).toEqual({ id: ADDED_ID, path: "platform" });
    expect(drafts).toEqual([{ level: "platform", label: "platform", name: "platform" }]);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.path).toBe("platform");
  });

  it("answers a held root by its stored id and adds nothing", async () => {
    const { container, drafts } = containerOf(configOf("platform", DEFAULT_LEVELS), {
      id: HELD_ID,
      scopePath: "platform",
    });
    expect(await ensureScopeRoot(container)).toEqual({ id: HELD_ID, path: "platform" });
    expect(drafts).toEqual([]);
  });

  it("uses a configured root label and first level as declared", async () => {
    const { container, drafts } = containerOf(
      configOf("acme", [
        { key: "organisation", recursive: true },
        { key: "store", recursive: false },
      ]),
    );
    expect(await ensureScopeRoot(container)).toEqual({ id: ADDED_ID, path: "acme" });
    expect(drafts).toEqual([{ level: "organisation", label: "acme", name: "acme" }]);
  });

  it("adds nothing and answers undefined without a database", async () => {
    const { container, bindings, drafts } = containerOf(configOf("platform", DEFAULT_LEVELS));
    bindings.delete(Database);
    expect(await ensureScopeRoot(container)).toBeUndefined();
    expect(drafts).toEqual([]);
  });
});
