/**
 * Stackra file contract:
 * Purpose: unit tests of `RunwayCutoverChecklistCommand` and `readCutoverSources` in a temporary repository that
 *          declares two sign-in providers (`providers.oauth`), an identity seed with a redirect URI and Sign in with
 *          Apple, and two members whose manifests receive webhooks: the checklist lists each once, the connection
 *          segment is dropped, `--summary` appends the same Markdown to the summary file, and a missing host is
 *          refused.
 * Boundary: test only; the summary append is replaced through the command's field.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3688.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { describe, expect, it } from "@stackra/testing";

import { RunwayCutoverChecklistCommand } from "#node/commands/runway-cutover-checklist.command";
import { readCutoverSources } from "#node/functions/read-cutover-sources.function";

/** A repository with two providers, a seed and two webhook-receiving members. */
function repository(): string {
  const root = mkdtempSync(join(tmpdir(), "runway-cutover-"));
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages: []\n");
  writeFileSync(
    join(root, "runway.yaml"),
    `version: 3
providers:
  oauth:
    google: { callbackPath: /auth/callback/google }
    github: { callbackPath: /auth/callback/github }
`,
  );
  mkdirSync(join(root, ".stackra/zitadel"), { recursive: true });
  writeFileSync(
    join(root, ".stackra/zitadel/seed.yaml"),
    `version: 1
apps:
  console:
    kind: web
    redirectUris:
      production: [https://app.old.example/auth/callback]
      staging: [https://staging.old.example/auth/callback]
appleSignIn: { teamId: ABCDE12345, serviceId: com.example.signin, keyId: ABCDE12345, privateKeySecret: APPLE_KEY }
`,
  );
  for (const [member, key] of [
    ["billing", "billing.stripe"],
    ["work", "work.linear"],
  ] as const) {
    mkdirSync(join(root, "services", member), { recursive: true });
    writeFileSync(
      join(root, "services", member, "stackra.manifest.json"),
      JSON.stringify({
        integrations: [
          {
            key,
            webhookPath: `/webhooks/${key.replace(".", "/")}/:connectionId`,
            roles: ["webhooks"],
          },
        ],
      }),
    );
  }
  return root;
}

describe(readCutoverSources, () => {
  /** Every declared source, sorted, the connection segment dropped, the environment's URIs only. */
  it("reads the providers, the seed's URIs for the environment and each webhook", () => {
    expect(readCutoverSources(repository(), "production")).toEqual({
      oauth: [
        { provider: "github", callbackPath: "/auth/callback/github" },
        { provider: "google", callbackPath: "/auth/callback/google" },
      ],
      redirectUris: [
        { app: "console", kind: "redirect", uri: "https://app.old.example/auth/callback" },
      ],
      appleServiceId: "com.example.signin",
      webhooks: [
        { key: "billing.stripe", path: "/webhooks/billing/stripe" },
        { key: "work.linear", path: "/webhooks/work/linear" },
      ],
    });
  });

  /** An empty repository declares nothing. */
  it("declares nothing without the files", () => {
    const root = mkdtempSync(join(tmpdir(), "runway-cutover-empty-"));
    expect(readCutoverSources(root, "production")).toEqual({
      oauth: [],
      redirectUris: [],
      webhooks: [],
    });
  });
});

describe(RunwayCutoverChecklistCommand, () => {
  /** The checklist prints and lands in the run summary too. */
  it("prints the checklist and appends it to the summary file", async () => {
    const cwd = repository();
    const appended: [string, string][] = [];
    class Checklist extends RunwayCutoverChecklistCommand {
      override append = (path: string, text: string) => {
        appended.push([path, text]);
      };
    }
    const result = await runCommandForTest(
      [Checklist],
      [
        "cutover:checklist",
        "--from",
        "app.old.example",
        "--to",
        "app.example.com",
        "--summary",
        "summary.md",
      ],
      { cwd },
    );
    const output = result.stdout + result.stderr;

    expect(result.exitCode).toBe(0);
    for (const url of [
      "https://app.example.com/auth/callback/google",
      "https://app.example.com/auth/callback/github",
      "https://app.example.com/auth/callback",
      "https://app.example.com/webhooks/billing/stripe",
      "https://app.example.com/webhooks/work/linear",
    ])
      expect(output).toContain(url);
    expect(output).toContain("Sign in with Apple (com.example.signin)");
    expect(output).toContain("7 URLs to change: 2 sign-in providers, 1 redirect URIs, 2 webhooks");
    expect(appended).toHaveLength(1);
    expect(appended[0]?.[0]).toBe(join(cwd, "summary.md"));
    expect(appended[0]?.[1]).toContain("## After cutover: app.old.example to app.example.com");
  });

  /** Both hosts are needed. */
  it("refuses a run without --from and --to", async () => {
    const result = await runCommandForTest([RunwayCutoverChecklistCommand], ["cutover:checklist"], {
      cwd: repository(),
    });
    expect(result.exitCode).not.toBe(0);
    expect(result.stdout + result.stderr).toContain("pass --from <old host> and --to <new host>");
  });
});
