/**
 * Stackra file contract:
 * Purpose: unit tests of `seedDevTenant` (STA-2829): with a root and the workspace's dev scope id it asks the scope
 *          package's `seedScopeNode` for that id at the tenant level, label `dev`, under the root, and answers its
 *          node; with no root or no id it seeds nothing and answers `undefined`.
 * Boundary: test only; `@stackra/scope/node`'s `seedScopeNode` is mocked, its own behaviour is the scope package's test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0327 (decision 8); STA-2829.
 */
import type { Container } from "@stackra/container";
import type { PublicId } from "@stackra/contracts";
import { seedScopeNode } from "@stackra/scope/node";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { TenancyScopes } from "#core/index";
import { seedDevTenant } from "#node/functions/seed-dev-tenant.function";

vi.mock("@stackra/scope/node", () => ({ seedScopeNode: vi.fn() }));

const ROOT = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w0", path: "platform" } as const;
const ID = "scp_01j9z3k4m5n6p7q8r9s0t1v2w3" as PublicId<"scp">;
const container = { get: vi.fn(), has: vi.fn() } as unknown as Pick<Container, "get" | "has">;

afterEach(() => {
  vi.mocked(seedScopeNode).mockReset();
});

describe(seedDevTenant, () => {
  it("seeds the dev scope id at the tenant level, label dev, under the root", async () => {
    vi.mocked(seedScopeNode).mockResolvedValue({ id: ID, path: "platform.dev" });
    expect(await seedDevTenant(container, ROOT, ID)).toEqual({ id: ID, path: "platform.dev" });
    expect(seedScopeNode).toHaveBeenCalledWith(container, ROOT, {
      id: ID,
      label: "dev",
      level: TenancyScopes.Tenant,
      name: "Dev tenant",
    });
  });

  it("seeds nothing without a root or a dev scope id", async () => {
    expect(await seedDevTenant(container, undefined, ID)).toBeUndefined();
    expect(await seedDevTenant(container, ROOT, undefined)).toBeUndefined();
    expect(seedScopeNode).not.toHaveBeenCalled();
  });
});
