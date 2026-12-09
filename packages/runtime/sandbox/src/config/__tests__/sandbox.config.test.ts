/**
 * Stackra file contract:
 * Purpose: unit tests of `SandboxConfig`: its defaults equal the shipped schema's (`none` host, `egress_gateway` fetch
 *          proxy, `memory` policies, `none` credentials, `log` audit), values override them, the secrets come from
 *          their variables, the schema refuses an unknown driver, a non-HTTPS Daytona API and a bad binding name, and
 *          every driver field's choices are exactly the candidates the manifest lists for the port it selects (the
 *          container resolves a selected port only by a candidate's name).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decision 26); ADR 0543.
 */
import { readFileSync } from "node:fs";

import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { Duration } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { SandboxConfig } from "#config/sandbox.config";
import { SANDBOX_CONFIG_SCHEMA } from "#core/constants/sandbox-config-schema.constant";
import { SandboxOptions } from "#core/schemas/sandbox-options.schema";

/** A secret store holding `values` by name. */
const secretsOf = (values: Readonly<Record<string, string>>): SecretStore =>
  new (class extends SecretStore {
    get(name: string): string | undefined {
      return values[name];
    }
  })();

describe(SandboxConfig, () => {
  it("defaults to no provider and the gateway's safe drivers, equal to the schema", () => {
    const config = buildConfig(SandboxConfig, {});
    expect(config).toMatchObject({
      host: "none",
      fetchProxy: "egress_gateway",
      policies: "memory",
      credentials: "none",
      audit: "log",
      egressTokenKey: "",
      daytonaApiKey: "",
    });
    const shape = { ...new SandboxOptions() };
    expect(SANDBOX_CONFIG_SCHEMA.parse({})).toEqual(shape);
  });

  it("takes values and secrets", () => {
    const config = buildConfig(SandboxConfig, {
      values: {
        host: "daytona",
        daytona: {
          apiUrl: "https://daytona.example/api",
          egressCidr: "203.0.113.10/32",
          timeout: Duration.seconds(45),
        },
      },
      secrets: secretsOf({ SANDBOX_DAYTONA_API_KEY: "dk", SANDBOX_EGRESS_TOKEN_KEY: "tk" }),
    });
    expect(config.host).toBe("daytona");
    expect(config.daytona.egressCidr).toBe("203.0.113.10/32");
    expect(config.daytona.timeout).toBe(Duration.seconds(45));
    expect(config.daytonaApiKey).toBe("dk");
    expect(config.egressTokenKey).toBe("tk");
  });

  it("defaults the Daytona control-call timeout to 30 seconds and refuses one past 5 minutes or not a duration", () => {
    expect(SANDBOX_CONFIG_SCHEMA.parse({}).daytona.timeout).toBe(Duration.seconds(30));
    for (const timeout of [Duration.minutes(6), "PT0S", "slow", 30_000])
      expect(SANDBOX_CONFIG_SCHEMA.safeParse({ daytona: { timeout } }).success).toBe(false);
  });

  it("refuses an unknown driver, a plain-HTTP Daytona API and a bad binding", () => {
    expect(SANDBOX_CONFIG_SCHEMA.safeParse({ host: "firecracker" }).success).toBe(false);
    expect(
      SANDBOX_CONFIG_SCHEMA.safeParse({ daytona: { apiUrl: "http://daytona.example" } }).success,
    ).toBe(false);
    expect(SANDBOX_CONFIG_SCHEMA.safeParse({ cloudflare: { binding: "sandbox" } }).success).toBe(
      false,
    );
  });

  it("offers exactly the driver names the manifest lists for each port it selects", () => {
    const manifest = JSON.parse(
      readFileSync(new URL("../../../stackra.manifest.json", import.meta.url), "utf8"),
    ) as { drivers: { port: string; candidates: string[]; selectedBy?: string }[] };
    const selected = manifest.drivers.filter((row) =>
      row.selectedBy?.startsWith("config:sandbox."),
    );
    expect(new Set(selected.map((row) => row.port))).toEqual(
      new Set([
        "EgressAuditSink",
        "EgressCredentialSource",
        "EgressPolicySource",
        "SandboxFetchProxy",
        "SandboxHost",
      ]),
    );
    for (const row of selected) {
      const field = (row.selectedBy ?? "").slice("config:sandbox.".length);
      // Through `unknown`: the shape also holds the nested `daytona` and `egress` objects, which have no `unwrap`.
      const shape = SANDBOX_CONFIG_SCHEMA.shape as unknown as Record<
        string,
        { unwrap: () => { options: readonly string[] } } | undefined
      >;
      // A config value that is not a candidate's name leaves the port unresolved when the app boots.
      expect(new Set(shape[field]?.unwrap().options ?? []), row.port).toEqual(
        new Set(row.candidates),
      );
    }
  });
});
