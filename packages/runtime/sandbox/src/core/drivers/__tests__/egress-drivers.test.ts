/**
 * Stackra file contract:
 * Purpose: unit tests of the egress port drivers: `MemoryEgressPolicySourceDriver` registers, copies and removes
 *          policies; `NoneEgressCredentialSourceDriver` adds nothing; `MemoryEgressCredentialSourceDriver` answers a
 *          tenant only its own connection; `MemoryEgressAuditSinkDriver` keeps entries and fails on request;
 *          `LogEgressAuditSinkDriver` writes one `sandbox_egress` info line per entry.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0543 (decisions 4 and 8).
 */
import { Logger } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import type { EgressAuditEntry } from "#contracts/index";
import { LogEgressAuditSinkDriver } from "#core/drivers/log-egress-audit-sink.driver";
import { MemoryEgressAuditSinkDriver } from "#core/drivers/memory-egress-audit-sink.driver";
import { MemoryEgressCredentialSourceDriver } from "#core/drivers/memory-egress-credential-source.driver";
import { MemoryEgressPolicySourceDriver } from "#core/drivers/memory-egress-policy-source.driver";
import { NoneEgressCredentialSourceDriver } from "#core/drivers/none-egress-credential-source.driver";
import { POLICY } from "#core/__tests__/fixtures/egress.fixture";

/** A logger that keeps its lines. */
class MemoryLogger extends Logger {
  readonly lines: [string, string, Readonly<Record<string, unknown>> | undefined][] = [];

  debug(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push(["debug", event, fields]);
  }

  info(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push(["info", event, fields]);
  }

  warn(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push(["warn", event, fields]);
  }

  error(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push(["error", event, fields]);
  }
}

const ENTRY: EgressAuditEntry = {
  at: "2026-12-08T09:00:00.000Z",
  scopeId: "ten_42",
  taskId: "task_7",
  actor: "agent_build",
  host: "api.github.com",
  method: "GET",
  path: "/user",
  decision: "allowed",
  status: 200,
  bytesOut: 0,
  bytesIn: 10,
  durationMs: 5,
  credential: true,
};

describe("egress drivers", () => {
  it("keeps policies by reference, as copies", async () => {
    const policies = new MemoryEgressPolicySourceDriver().register("task_7", POLICY);
    const loaded = await policies.policyFor("task_7");
    expect(loaded).toEqual(POLICY);
    const allow = loaded?.allow as string[] | undefined;
    allow?.push("evil.example");
    expect((await policies.policyFor("task_7"))?.allow).toEqual(POLICY.allow);
    policies.remove("task_7");
    expect(await policies.policyFor("task_7")).toBeUndefined();
  });

  it("adds no credential with none, and only a tenant's own with memory", async () => {
    expect(await new NoneEgressCredentialSourceDriver().headersFor()).toEqual({});
    const memory = new MemoryEgressCredentialSourceDriver().set("ten_1", "conn", "API.github.com", {
      authorization: "Bearer a",
    });
    expect(await memory.headersFor("ten_1", "conn", "api.github.com")).toEqual({
      authorization: "Bearer a",
    });
    expect(await memory.headersFor("ten_2", "conn", "api.github.com")).toEqual({});
  });

  it("keeps audit entries in memory and fails on request", async () => {
    const audit = new MemoryEgressAuditSinkDriver();
    await audit.write(ENTRY);
    expect(audit.entries).toEqual([ENTRY]);
    audit.failWrites();
    await expect(audit.write(ENTRY)).rejects.toThrow();
    audit.failWrites(false);
    await audit.write(ENTRY);
    expect(audit.entries).toHaveLength(2);
  });

  it("writes one sandbox_egress info line per entry", async () => {
    const logger = new MemoryLogger();
    await new LogEgressAuditSinkDriver(logger).write(ENTRY);
    expect(logger.lines).toEqual([["info", "sandbox_egress", { ...ENTRY }]]);
  });
});
