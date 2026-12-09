/**
 * Stackra file contract:
 * Purpose: the end-to-end proof of plan A17 (STA-3273): on a real Docker host, a created app's `/healthz` and
 *          `/readyz` are served through the whole Compose path. The compose provider runs as `stackra deploy` runs
 *          it: gen's real exporter writes the build folder, the engine builds each member's image, `up` starts
 *          Postgres, the roles and migrate one-offs, the queue and the app, and `verify` asks every replica of the
 *          probe owner on its published port for both routes, which must answer as gen's probe routes do (200, the
 *          healthy `status`, `cache-control: no-store`). It then asks `/readyz` once more itself and checks the bare
 *          body. The environment is removed afterwards, its volumes and images too.
 * Boundary: integration tier (`.int`), run by `test:int`, and only on a host that names a prepared app: a git
 *           checkout of an app made by `stackra create` with the `compose` hosting preset, installed
 *           (`pnpm install`) and generated (`stackra gen`), in `STACKRA_COMPOSE_PROOF_APP`. Without it the suite is
 *           skipped. Needs Docker and the network for the engine and image pulls. Every secret is a throwaway value
 *           made here for this run and written only to the environment's ignored secrets file. It deploys
 *           `STACKRA_COMPOSE_PROOF_ENV` (default `preview`, so a real staging or production on the host is never
 *           touched) and refuses `production`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0182 (integration tier); ADR 0190 (health); ADR 0352 (decision 3); the 2026-12-04 loop 1
 *                     plan, step 10 and item A17; STA-3273; STA-3274.
 */
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";

import { Enum, HealthStatus } from "@stackra/contracts";
import { experimentalExportBuildFolder } from "@stackra/gen/node";
import { afterAll, describe, expect, it } from "@stackra/testing";

import { RunwayEnvironment } from "#core/enums/runway-environment.enum";
import { composeSecretNamesOf } from "#core/functions/compose-secret-names-of.function";
import type { DeployTarget } from "#core/types/deploy-target.type";
import { ComposeProviderDriver } from "#node/drivers/compose-provider.driver";
import { composeDown } from "#node/functions/compose-down.function";
import { composeExport } from "#node/functions/compose-export.function";
import { composeProbeOriginsOf } from "#node/functions/compose-probe-origins-of.function";
import { readComposeContext } from "#node/functions/read-compose-context.function";
import { runProgram } from "#node/functions/run-program.function";
import { writeComposeSecrets } from "#node/functions/write-compose-secrets.function";

/** The prepared app's checkout; the suite is skipped without one. */
const APP = process.env["STACKRA_COMPOSE_PROOF_APP"] ?? "";

/**
 * The environment the proof deploys; never production. A value that is not a runway environment falls back to
 * `preview`, so a misspelt name never deploys anything else.
 */
const ENVIRONMENT: RunwayEnvironment = ((): RunwayEnvironment => {
  const named = process.env["STACKRA_COMPOSE_PROOF_ENV"] ?? "";
  return Enum.values(RunwayEnvironment).find((environment) => environment === named) ?? "preview";
})();

/** How long the export, the engine build, the up and the verify may take together. */
const PROOF_TIMEOUT_MS = 30 * 60 * 1000;

/** The services target of the environment, as `deployTargets` gives it for a compose environment. */
const TARGET: DeployTarget = {
  id: `${ENVIRONMENT}/services`,
  environment: ENVIRONMENT,
  kind: "services",
  destination: "compose",
  settings: {},
  scope: {},
};

/** A throwaway value the secrets file accepts (base64url: `A-Z a-z 0-9 - _`, 32 characters). */
const throwaway = (): string => randomBytes(24).toString("base64url");

describe.skipIf(APP === "")("compose: the probe routes served end to end (plan A17)", () => {
  let deployed = false;

  afterAll(async () => {
    if (!deployed) return;
    await composeDown(readComposeContext(APP, ENVIRONMENT), {
      run: runProgram,
      log: () => undefined,
      volumes: true,
      images: true,
    });
  }, PROOF_TIMEOUT_MS);

  it(
    "deploys the app with the compose provider and serves /healthz and /readyz on every replica",
    async () => {
      expect(ENVIRONMENT).not.toBe("production");
      // The secrets file needs the build facts, so the folder is exported first; apply exports it again.
      composeExport(APP, ENVIRONMENT, experimentalExportBuildFolder);
      const context = readComposeContext(APP, ENVIRONMENT);
      const values = Object.fromEntries(
        composeSecretNamesOf(context.facts, context.memberSecrets).map((name) => [
          name,
          throwaway(),
        ]),
      );
      writeComposeSecrets(context, values);

      const sha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: APP, encoding: "utf8" }).trim();
      const compose = Object.assign(new ComposeProviderDriver(), {
        root: APP,
        exportBuildFolder: experimentalExportBuildFolder,
      });
      deployed = true;
      const record = await compose.apply(TARGET, sha);
      expect(record).toMatchObject({ target: TARGET.id, sha });
      expect(await compose.current(TARGET)).toBe(sha);

      // The provider's own check: every replica of the probe owner answers both routes as gen's do.
      expect(await compose.verify(TARGET, record)).toEqual({ status: HealthStatus.Up });

      // And the bare readiness body, asked directly on the published port.
      const [origin] = composeProbeOriginsOf(readComposeContext(APP, ENVIRONMENT));
      const ready = await fetch(`${origin ?? ""}/readyz`);
      expect(ready.status).toBe(200);
      expect(await ready.json()).toEqual({ status: "ready" });
      expect(ready.headers.get("cache-control")).toContain("no-store");
    },
    PROOF_TIMEOUT_MS,
  );
});
