/**
 * Stackra file contract:
 * Purpose: proves that every runway provider driver's own HTTP call has a timeout: with a hanging upstream, each
 *          driver's default `fetch` (the store, vault, identity, database and Cloudflare API drivers), the Cloudflare
 *          Workers and Workers for Platforms smoke and API reads, the Encore Cloud `/readyz` probe (at the configured
 *          `providerTimeout`), the Workers for Platforms upload API (at `uploadTimeout`) and the GitHub OIDC proof each end
 *          in `request_timed_out` at exactly their configured time, never a hang.
 * Boundary: test only; a stubbed global fetch and fake timers, so nothing leaves the process and no real second passes.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { buildConfig } from "@stackra/config";
import { Duration } from "@stackra/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { RunwayConfig } from "#config/runway.config";
import { PROVIDER_TIMEOUTS } from "#node/constants/provider-timeouts.constant";
import { AscAppleDeveloperDriver } from "#node/drivers/asc-apple-developer.driver";
import { CloudflareApiResourcesDriver } from "#node/drivers/cloudflare-api-resources.driver";
import { CloudflareHyperdriveConfigsDriver } from "#node/drivers/cloudflare-hyperdrive-configs.driver";
import { CloudflareSecretsStoreDriver } from "#node/drivers/cloudflare-secrets-store.driver";
import { CloudflareWfpProviderDriver } from "#node/drivers/cloudflare-wfp-provider.driver";
import { CloudflareWorkersForPlatformsDriver } from "#node/drivers/cloudflare-workers-for-platforms.driver";
import { CloudflareWorkersProviderDriver } from "#node/drivers/cloudflare-workers-provider.driver";
import { EncoreCloudProviderDriver } from "#node/drivers/encore-cloud-provider.driver";
import { ExpoGraphqlProjectsDriver } from "#node/drivers/expo-graphql-projects.driver";
import { FirebaseManagementDriver } from "#node/drivers/firebase-management.driver";
import { GoogleCloudDriver } from "#node/drivers/google-cloud.driver";
import { GooglePlayConsoleDriver } from "#node/drivers/google-play-console.driver";
import { InfisicalVaultProvisionerDriver } from "#node/drivers/infisical-vault-provisioner.driver";
import { InfisicalVaultWriterDriver } from "#node/drivers/infisical-vault-writer.driver";
import { PigstyDatabaseClusterDriver } from "#node/drivers/pigsty-database-cluster.driver";
import { SentryApiProjectsDriver } from "#node/drivers/sentry-api-projects.driver";
import { ZitadelIdentityProviderAdminDriver } from "#node/drivers/zitadel-identity-provider-admin.driver";
import { ZitadelServiceAccountsDriver } from "#node/drivers/zitadel-service-accounts.driver";
import { proveGithubJob } from "#node/functions/prove-github-job.function";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** A global fetch whose upstream never answers: each request settles only when its own signal aborts. */
function hangingUpstream() {
  const fetcher = vi.fn(
    (request: Request) =>
      new Promise<Response>((_resolve, reject) => {
        request.signal.addEventListener("abort", () => {
          reject(request.signal.reason);
        });
      }),
  );
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

/**
 * Starts `call` against a hanging upstream and runs the clock past `timeout`, twice over, because a GET is safe to
 * repeat (two attempts, each given the whole time, with a backoff between them).
 */
async function timedOutAfter(call: () => Promise<unknown>, timeout: Duration): Promise<unknown> {
  const pending = call().then(
    () => undefined,
    (error: unknown) => error,
  );
  await vi.advanceTimersByTimeAsync(Duration.toMilliseconds(timeout) * 2 + 10_000);
  return pending;
}

/** A driver of a `fetch: typeof fetch` field, by file name. */
const FETCH_FIELD_DRIVERS: readonly (readonly [string, () => { fetch: typeof fetch }])[] = [
  ["asc-apple-developer", () => new AscAppleDeveloperDriver()],
  ["cloudflare-api-resources", () => new CloudflareApiResourcesDriver()],
  ["cloudflare-hyperdrive-configs", () => new CloudflareHyperdriveConfigsDriver()],
  ["cloudflare-secrets-store", () => new CloudflareSecretsStoreDriver()],
  ["expo-graphql-projects", () => new ExpoGraphqlProjectsDriver()],
  ["firebase-management", () => new FirebaseManagementDriver()],
  ["google-cloud", () => new GoogleCloudDriver()],
  ["google-play-console", () => new GooglePlayConsoleDriver()],
  ["infisical-vault-provisioner", () => new InfisicalVaultProvisionerDriver()],
  ["infisical-vault-writer", () => new InfisicalVaultWriterDriver()],
  ["pigsty-database-cluster", () => new PigstyDatabaseClusterDriver()],
  ["sentry-api-projects", () => new SentryApiProjectsDriver()],
  ["zitadel-identity-provider-admin", () => new ZitadelIdentityProviderAdminDriver()],
  ["zitadel-service-accounts", () => new ZitadelServiceAccountsDriver()],
];

/** The GitHub OIDC proof of a job whose runner never answers, bounded by `timeout` (the shipped time when absent). */
const proof = (timeout?: Duration) => () =>
  proveGithubJob({
    github: { org: "acme", repo: "platform", environments: {} },
    env: {
      ACTIONS_ID_TOKEN_REQUEST_URL: "https://runner.test/token",
      ACTIONS_ID_TOKEN_REQUEST_TOKEN: "t",
    },
    ...(timeout === undefined ? {} : { timeout }),
  });

describe("every runway provider driver's own HTTP call", () => {
  for (const [name, make] of FETCH_FIELD_DRIVERS)
    it(`${name} gives up on a provider that never answers at the configured 30 s`, async () => {
      hangingUpstream();
      const driver = make();
      const error = await timedOutAfter(
        () => driver.fetch("https://provider.test/v1/things"),
        PROVIDER_TIMEOUTS.provider,
      );
      expect(error).toMatchObject({ code: "request_timed_out", timeout: Duration.seconds(30) });
    });

  it("cloudflare-workers-provider bounds its smoke request and its API read at 30 s", async () => {
    hangingUpstream();
    const driver = new CloudflareWorkersProviderDriver();
    expect(
      await timedOutAfter(
        () => driver.fetch("https://app.test/-/version"),
        PROVIDER_TIMEOUTS.provider,
      ),
    ).toMatchObject({ code: "request_timed_out", timeout: Duration.seconds(30) });
    expect(
      await timedOutAfter(
        () => driver.read("/accounts/a/workers", "token"),
        PROVIDER_TIMEOUTS.provider,
      ),
    ).toMatchObject({ code: "request_timed_out", timeout: Duration.seconds(30) });
  });

  it("cloudflare-wfp-provider bounds its verify request at 30 s", async () => {
    hangingUpstream();
    const driver = new CloudflareWfpProviderDriver();
    expect(
      await timedOutAfter(() => driver.fetch("https://tenant.test/"), PROVIDER_TIMEOUTS.provider),
    ).toMatchObject({ code: "request_timed_out", timeout: Duration.seconds(30) });
  });

  it("cloudflare-workers-for-platforms bounds every API call at the 60 s upload timeout", async () => {
    hangingUpstream();
    const api = CloudflareWorkersForPlatformsDriver.connect("a".repeat(32), "token");
    expect(
      await timedOutAfter(() => api.script("agentic-apps", "shop-42"), PROVIDER_TIMEOUTS.upload),
    ).toMatchObject({ code: "request_timed_out", timeout: Duration.seconds(60) });
  });

  it("encore-cloud bounds its /readyz probe at the configured providerTimeout", async () => {
    const fetcher = hangingUpstream();
    const config = buildConfig(RunwayConfig, {
      values: { encoreApp: "acme", providerTimeout: Duration.seconds(7) },
    });
    const driver = new EncoreCloudProviderDriver(config);
    const pending = driver
      .fetch("https://acme.test/readyz", { method: "POST" })
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(7000);
    expect(await pending).toMatchObject({
      code: "request_timed_out",
      timeout: Duration.seconds(7),
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("the GitHub OIDC proof gives up on a runner that never answers, at the timeout it is given", async () => {
    hangingUpstream();
    expect(await timedOutAfter(proof(), PROVIDER_TIMEOUTS.provider)).toMatchObject({
      code: "request_timed_out",
      timeout: Duration.seconds(30),
    });
    expect(await timedOutAfter(proof(Duration.seconds(4)), Duration.seconds(4))).toMatchObject({
      code: "request_timed_out",
      timeout: Duration.seconds(4),
    });
  });
});
