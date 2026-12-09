/**
 * Stackra file contract:
 * Purpose: unit tests of the Compose stack planners (STA-3856 gap G1): `composeStackSettingsOf` fills the defaults and
 *          refuses, each at its `targets.compose…` path, an unpinned image, a lower-case secret name, a host bind mount,
 *          an undeclared host, a network the host does not declare, a `dependsOn` on an unknown service, an output
 *          on an unknown service, and an ingress service off the ingress network; `composeStackRenderOf` renders the
 *          ZITADEL stack (project name, secret references and no value, doubled `$`, health-aware `depends_on`, the
 *          tunnel alias, the external host network, the vault folder, the outputs) and refuses an unknown stack or
 *          environment; `composeStacksOf` lists an environment's stacks.
 * Boundary: test only; plain objects, no file, host or vault.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3856.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { composeStackRenderOf } from "#core/functions/compose-stack-render-of.function";
import { composeStackSettingsOf } from "#core/functions/compose-stack-settings-of.function";
import { composeStacksOf } from "#core/functions/compose-stacks-of.function";
import {
  composeStackRoot,
  digestOf,
} from "#core/functions/__tests__/fixtures/compose-stack-root.fixture";
import type { ComposeStackFixture } from "#core/functions/__tests__/fixtures/compose-stack-root.fixture";

/** The issues' paths `composeStackSettingsOf` throws for the fixture after `change`. */
function pathsOf(change: (fixture: ComposeStackFixture) => void): string[] {
  try {
    composeStackSettingsOf(composeStackRoot(change));
  } catch (error) {
    if (error instanceof RunwayInvalidError) return error.issues.map(({ path }) => path);
    throw error;
  }
  return [];
}

describe("composeStackSettingsOf", () => {
  it("fills the defaults of a host and a stack", () => {
    const settings = composeStackSettingsOf(composeStackRoot());
    expect(settings.hosts["ops"]).toMatchObject({ dir: "/opt/stackra", sudo: true });
    expect(settings.stacks["zitadel"]).toMatchObject({ keep: 5, health: { timeoutSeconds: 300 } });
    expect(settings.stacks["zitadel"]?.services["postgres"]?.networks).toEqual(["internal"]);
  });

  it("answers no host and no stack for a root without targets.compose", () => {
    expect(composeStackSettingsOf({ version: 3 } as never)).toEqual({ hosts: {}, stacks: {} });
  });

  it("refuses an image not pinned by digest", () => {
    expect(
      pathsOf(({ zitadel }) => {
        (zitadel.services["postgres"] as Record<string, unknown>)["image"] = "postgres:17";
      }),
    ).toEqual(["targets.compose.stacks.zitadel.services.postgres.image"]);
  });

  it("refuses a secret name the vault would not hold as a shell-safe name", () => {
    expect(
      pathsOf(({ zitadel }) => {
        (zitadel.services["postgres"] as Record<string, unknown>)["secrets"] = {
          POSTGRES_PASSWORD: "zitadel-db-password",
        };
      }),
    ).toEqual(["targets.compose.stacks.zitadel.services.postgres.secrets.POSTGRES_PASSWORD"]);
  });

  it("refuses a host bind mount", () => {
    expect(
      pathsOf(({ zitadel }) => {
        (zitadel.services["postgres"] as Record<string, unknown>)["volumes"] = [
          "/srv/pg:/var/lib/postgresql/data",
        ];
      }),
    ).toEqual(["targets.compose.stacks.zitadel.services.postgres.volumes.0"]);
  });

  it("refuses an undeclared host", () => {
    expect(
      pathsOf(({ zitadel }) => {
        zitadel["host"] = "apps";
      }),
    ).toEqual(["targets.compose.stacks.zitadel.host"]);
  });

  it("refuses a network the host does not declare, and a dependency on an unknown service", () => {
    expect(
      pathsOf(({ zitadel }) => {
        const service = zitadel.services["zitadel"] as Record<string, unknown>;
        service["networks"] = ["internal", "tunnel", "egress"];
        service["dependsOn"] = ["postgres", "cache"];
      }),
    ).toEqual([
      "targets.compose.stacks.zitadel.services.zitadel.networks",
      "targets.compose.stacks.zitadel.services.zitadel.dependsOn",
    ]);
  });

  it("refuses an output whose service is not in the stack", () => {
    expect(
      pathsOf(({ zitadel }) => {
        zitadel["outputs"] = {
          STACKRA_ZITADEL_BOOTSTRAP_TOKEN: { service: "login", file: "/pat" },
        };
      }),
    ).toEqual(["targets.compose.stacks.zitadel.outputs.STACKRA_ZITADEL_BOOTSTRAP_TOKEN.service"]);
  });

  it("refuses an ingress service that is not on the tunnel network", () => {
    expect(
      pathsOf(({ zitadel }) => {
        (zitadel.services["zitadel"] as Record<string, unknown>)["networks"] = ["internal"];
      }),
    ).toEqual(["targets.compose.stacks.zitadel.services.zitadel.networks"]);
  });
});

describe("composeStackRenderOf", () => {
  const settings = composeStackSettingsOf(composeStackRoot());
  const render = composeStackRenderOf(settings, "zitadel", "staging");

  it("names the project, host folder, vault folder and secret names", () => {
    expect(render).toMatchObject({
      project: "stackra-zitadel-staging",
      host: { key: "ops", ssh: "ssh-ops.figentra.com", sudo: true },
      folder: "/opt/stackra/stackra-zitadel-staging",
      vaultPath: "figentra-os/staging:/runtime/zitadel",
      secrets: ["ZITADEL_DB_PASSWORD", "ZITADEL_MASTERKEY"],
      healthTimeoutSeconds: 300,
      keep: 5,
    });
    expect(render.services).toEqual([
      { name: "postgres", image: `postgres:17@${digestOf("a")}` },
      { name: "zitadel", image: `ghcr.io/zitadel/zitadel:v4.0.0@${digestOf("b")}` },
    ]);
  });

  it("puts each secret in as a reference the host fills, never a value", () => {
    const zitadel = render.document.services["zitadel"] as { environment: Record<string, string> };
    expect(zitadel.environment["ZITADEL_MASTERKEY"]).toBe(
      "${ZITADEL_MASTERKEY:?ZITADEL_MASTERKEY is read from the vault by runway compose deploy}",
    );
    expect(zitadel.environment["ZITADEL_DATABASE_POSTGRES_USER_PASSWORD"]).toMatch(
      /^\$\{ZITADEL_DB_PASSWORD:\?/,
    );
    expect(zitadel.environment["ZITADEL_EXTERNALPORT"]).toBe("443");
  });

  it("doubles every $ of a plain value so Compose never interpolates configuration", () => {
    const priced = composeStackRenderOf(
      composeStackSettingsOf(
        composeStackRoot(({ zitadel }) => {
          (zitadel.services["postgres"] as Record<string, unknown>)["environment"] = {
            PGOPTIONS: "a$b",
          };
        }),
      ),
      "zitadel",
      "staging",
    );
    expect(priced.document.services["postgres"]?.["environment"]).toMatchObject({
      PGOPTIONS: "a$$b",
    });
  });

  it("waits for a dependency's health and joins the tunnel under the stack's alias", () => {
    const zitadel = render.document.services["zitadel"] as Record<string, unknown>;
    expect(zitadel["depends_on"]).toEqual({ postgres: { condition: "service_healthy" } });
    expect(zitadel["networks"]).toEqual({ internal: {}, tunnel: { aliases: ["zitadel-staging"] } });
    expect(zitadel["healthcheck"]).toEqual({
      test: ["CMD", "/app/zitadel", "ready"],
      interval: "10s",
      start_period: "60s",
    });
    expect(render.document.networks).toEqual({
      internal: { internal: true },
      tunnel: { external: true, name: "ops_tunnel" },
    });
    expect(render.document.volumes).toEqual({ "pg-data": {}, machinekey: {} });
  });

  it("names the outputs copied into the vault", () => {
    expect(render.outputs).toEqual([
      { name: "STACKRA_ZITADEL_BOOTSTRAP_TOKEN", service: "zitadel", file: "/machinekey/pat" },
    ]);
  });

  it("names the tunnel route with an HTTP/2 origin", () => {
    expect(render.ingress).toEqual({
      hostname: "id.staging.figentra.com",
      service: "http://zitadel-staging:8080",
      http2Origin: true,
    });
  });

  it("refuses an unknown stack and an environment the stack does not run in", () => {
    expect(() => composeStackRenderOf(settings, "vault", "staging")).toThrow(RunwayUnresolvedError);
    expect(() => composeStackRenderOf(settings, "zitadel", "production")).toThrow(
      "does not run in production",
    );
  });
});

describe("composeStacksOf", () => {
  it("lists the stacks of an environment only", () => {
    const settings = composeStackSettingsOf(composeStackRoot());
    expect(composeStacksOf(settings, "staging")).toEqual(["zitadel"]);
    expect(composeStacksOf(settings, "production")).toEqual([]);
  });
});
