/**
 * Stackra file contract:
 * Purpose: unit tests of `provisionCloudflareResources` and its record (STA-3856): `apply` creates only what is
 *          missing and answers each bucket's name and each namespace's id under its variable; a second run creates
 *          nothing; `names` calls nothing; `plan` lists and says what is missing without creating; a KV title two
 *          namespaces hold is refused before anything is created; and `writeCloudflareResourceIds` /
 *          `cloudflareResourceEnvOf` round-trip the variables, keeping ones an earlier run recorded.
 * Boundary: test only; the memory driver and a temporary folder, so nothing reaches Cloudflare.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 3 and 4); STA-3856.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "@stackra/testing";

import { CloudflareResourceKind } from "#core/enums/cloudflare-resource-kind.enum";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { CloudflareResourcePlan } from "#core/types/cloudflare-resource-plan.type";
import { MemoryCloudflareResourcesDriver } from "#node/drivers/memory-cloudflare-resources.driver";
import { cloudflareResourceEnvOf } from "#node/functions/cloudflare-resource-env-of.function";
import { provisionCloudflareResources } from "#node/functions/provision-cloudflare-resources.function";
import { writeCloudflareResourceIds } from "#node/functions/write-cloudflare-resource-ids.function";

/** A queue with its dead letter queue, a bucket and a KV namespace. */
const PLAN: CloudflareResourcePlan = {
  environment: "staging",
  resources: [
    {
      kind: CloudflareResourceKind.Queue,
      name: "staging-identity-jobs",
      members: ["identity"],
      variables: [],
    },
    {
      kind: CloudflareResourceKind.Queue,
      name: "staging-identity-jobs-dlq",
      members: ["identity"],
      variables: [],
      deadLetter: true,
    },
    {
      kind: CloudflareResourceKind.Bucket,
      name: "identity-staging-media",
      members: ["identity"],
      variables: ["IDENTITY_MEDIA_BUCKET"],
    },
    {
      kind: CloudflareResourceKind.Kv,
      name: "identity-staging-login-directory",
      members: ["identity"],
      variables: ["LOGIN_DIRECTORY_KV_ID"],
    },
  ],
};

const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

describe(provisionCloudflareResources, () => {
  it("creates what is missing, answers the variables, and creates nothing on a second run", async () => {
    const account = new MemoryCloudflareResourcesDriver();
    account.queues.add("staging-identity-jobs");
    const lines: string[] = [];

    const first = await provisionCloudflareResources(PLAN, {
      resources: account,
      log: (line) => lines.push(line),
    });

    expect(account.calls).toEqual([
      "create queue staging-identity-jobs-dlq",
      "create bucket identity-staging-media",
      "create kv identity-staging-login-directory",
    ]);
    expect(first.resources.map((outcome) => outcome.state)).toEqual([
      "exists",
      "created",
      "created",
      "created",
    ]);
    expect(first.variables).toEqual({
      IDENTITY_MEDIA_BUCKET: "identity-staging-media",
      LOGIN_DIRECTORY_KV_ID: "kv-1",
    });
    expect(lines).toContain(
      "queue staging-identity-jobs-dlq: created for identity (dead letter queue)",
    );

    const second = await provisionCloudflareResources(PLAN, {
      resources: account,
      log: () => undefined,
    });

    expect(account.calls).toHaveLength(3);
    expect(second.resources.every((outcome) => outcome.state === "exists")).toBe(true);
    expect(second.variables).toEqual(first.variables);
  });

  it("calls nothing with names, and creates nothing with plan", async () => {
    const account = new MemoryCloudflareResourcesDriver();
    let listed = 0;
    account.listQueues = async () => {
      listed += 1;
      return [];
    };

    const names = await provisionCloudflareResources(PLAN, {
      resources: account,
      mode: "names",
      log: () => undefined,
    });
    expect([listed, account.calls]).toEqual([0, []]);
    expect(names.resources.every((outcome) => outcome.state === "planned")).toBe(true);
    expect(names.variables).toEqual({ IDENTITY_MEDIA_BUCKET: "identity-staging-media" });

    const planned = await provisionCloudflareResources(PLAN, {
      resources: account,
      mode: "plan",
      log: () => undefined,
    });
    expect([listed, account.calls]).toEqual([1, []]);
    expect(planned.resources.map((outcome) => outcome.state)).toEqual([
      "missing",
      "missing",
      "missing",
      "missing",
    ]);
  });

  it("refuses a KV title two namespaces hold before creating anything", async () => {
    const account = new MemoryCloudflareResourcesDriver();
    account.namespaces.push(
      { id: "kv-a", title: "identity-staging-login-directory" },
      { id: "kv-b", title: "identity-staging-login-directory" },
    );

    await expect(
      provisionCloudflareResources(PLAN, { resources: account, log: () => undefined }),
    ).rejects.toThrow(RunwayUnresolvedError);
    expect(account.calls).toEqual([]);
  });
});

describe(writeCloudflareResourceIds, () => {
  it("records the variables for cloudflareResourceEnvOf, keeping earlier ones", async () => {
    const root = mkdtempSync(join(tmpdir(), "runway-resources-record-"));
    folders.push(root);
    expect(cloudflareResourceEnvOf(root, "staging")).toEqual({});

    const account = new MemoryCloudflareResourcesDriver();
    const report = await provisionCloudflareResources(PLAN, {
      resources: account,
      log: () => undefined,
    });
    const path = writeCloudflareResourceIds(root, report);
    expect(path).toBe(join(root, ".stackra/runway/cloudflare-resources.staging.json"));

    writeCloudflareResourceIds(root, {
      environment: "staging",
      resources: [],
      variables: { OTHER_KV_ID: "kv-9" },
    });
    expect(cloudflareResourceEnvOf(root, "staging")).toEqual({
      IDENTITY_MEDIA_BUCKET: "identity-staging-media",
      LOGIN_DIRECTORY_KV_ID: "kv-1",
      OTHER_KV_ID: "kv-9",
    });
  });
});
