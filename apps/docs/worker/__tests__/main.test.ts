/**
 * Stackra file contract:
 * Purpose: unit tests of the `stackra-docs` Worker script: `/-/version` names the running version in its body and its
 *          `x-stackra-version` header, uncached; `/.well-known/security.txt` serves the RFC 9116 contact file and the
 *          legacy `/security.txt` redirects to it; the paths the script answers are exactly wrangler's
 *          `run_worker_first`; any other path is the static site (the ASSETS binding).
 * Boundary: test only; a recording fake ASSETS binding; reads wrangler.jsonc from disk.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0536; RFC 9116; launch checklist item A31.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

import worker from "../main";
import { SCRIPT_PATHS } from "../script-paths";

const VERSION = "dc8dcd28-271b-4367-9840-6c244f84cb40";

/** The docs member's folder, from this file. */
const MEMBER = join(dirname(fileURLToPath(import.meta.url)), "../..");

/** A docs environment whose ASSETS binding records what it was asked for. */
function envOf() {
  const asked: string[] = [];
  return {
    asked,
    env: {
      ASSETS: {
        fetch: (request: Request) => {
          asked.push(new URL(request.url).pathname);
          return Promise.resolve(new Response("<html>", { status: 200 }));
        },
      },
      CF_VERSION_METADATA: { id: VERSION },
    },
  };
}

/** The `assets.run_worker_first` list of wrangler.jsonc, with its line comments removed. */
function runWorkerFirst(): string[] {
  const text = readFileSync(join(MEMBER, "wrangler.jsonc"), "utf8")
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("//"))
    .join("\n")
    .replaceAll(/,(\s*[}\]])/g, "$1");
  return (JSON.parse(text) as { assets: { run_worker_first: string[] } }).assets.run_worker_first;
}

/** The fields of a security.txt body, by name, in order. */
function fieldsOf(body: string): [string, string][] {
  return body
    .split("\n")
    .filter((line) => line !== "" && !line.startsWith("#"))
    .map((line) => {
      const colon = line.indexOf(": ");
      return [line.slice(0, colon), line.slice(colon + 2)];
    });
}

describe("the docs Worker script", () => {
  it("names the version that runs at /-/version", async () => {
    const { env, asked } = envOf();
    const response = await worker.fetch(new Request("https://docs.example/-/version"), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ version: VERSION });
    expect(response.headers.get("x-stackra-version")).toBe(VERSION);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(asked).toEqual([]);
  });

  it("hands every other path to the static site", async () => {
    const { env, asked } = envOf();
    const response = await worker.fetch(new Request("https://docs.example/adr"), env);
    expect(await response.text()).toBe("<html>");
    expect(asked).toEqual(["/adr"]);
  });

  it("refuses a write to /-/version", async () => {
    const { env } = envOf();
    const response = await worker.fetch(
      new Request("https://docs.example/-/version", { method: "POST" }),
      env,
    );
    expect(response.status).toBe(405);
  });

  it("answers exactly the paths wrangler runs the script first for", async () => {
    // A path the script answers but wrangler does not list never reaches the script in production, and a listed path
    // the script does not answer falls through to the static site: the two lists are equal.
    expect(runWorkerFirst().toSorted()).toEqual([...SCRIPT_PATHS].toSorted());
    const { env, asked } = envOf();
    for (const path of runWorkerFirst()) {
      const response = await worker.fetch(new Request(`https://docs.example${path}`), env);
      expect(response.status, path).toBeLessThan(400);
    }
    expect(asked).toEqual([]);
  });
});

describe("security.txt on the docs Worker", () => {
  it("serves the contact file as plain text at /.well-known/security.txt", async () => {
    const { env, asked } = envOf();
    const response = await worker.fetch(
      new Request("https://docs.example/.well-known/security.txt"),
      env,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(asked).toEqual([]);
    const fields = fieldsOf(await response.text());
    const names = fields.map(([name]) => name);
    // RFC 9116 section 2.5: Contact and Expires are required; Expires appears once.
    expect(names).toContain("Contact");
    expect(names.filter((name) => name === "Expires")).toHaveLength(1);
    expect(names).toEqual(expect.arrayContaining(["Policy", "Canonical", "Preferred-Languages"]));
  });

  it("names the private report routes and the disclosure page over HTTPS", async () => {
    const { env } = envOf();
    const response = await worker.fetch(
      new Request("https://docs.example/.well-known/security.txt"),
      env,
    );
    const fields = fieldsOf(await response.text());
    const contacts = fields.filter(([name]) => name === "Contact").map(([, value]) => value);
    expect(contacts).toEqual([
      "https://github.com/stackra-inc/stackra/security/advisories/new",
      "mailto:security@figentra.com",
    ]);
    const value = (name: string) => fields.find(([field]) => field === name)?.[1];
    expect(value("Policy")).toBe("https://docs.stackra.figentra.com/customers/disclosure");
    expect(value("Canonical")).toBe("https://docs.stackra.figentra.com/.well-known/security.txt");
  });

  it("has not expired, and expires less than a year after its review", async () => {
    // Fails once the date passes: renew Expires in worker/security-txt.ts (RFC 9116 section 2.5.5).
    const { env } = envOf();
    const response = await worker.fetch(
      new Request("https://docs.example/.well-known/security.txt"),
      env,
    );
    const expires = fieldsOf(await response.text()).find(([name]) => name === "Expires")?.[1];
    const at = Date.parse(expires ?? "");
    expect(Number.isNaN(at)).toBe(false);
    expect(at).toBeGreaterThan(Date.now());
    expect(at - Date.parse("2026-12-06T00:00:00.000Z")).toBeLessThanOrEqual(366 * 24 * 3600 * 1000);
  });

  it("answers HEAD with no body and refuses a write", async () => {
    const { env } = envOf();
    const head = await worker.fetch(
      new Request("https://docs.example/.well-known/security.txt", { method: "HEAD" }),
      env,
    );
    expect(head.status).toBe(200);
    expect(await head.text()).toBe("");
    const post = await worker.fetch(
      new Request("https://docs.example/.well-known/security.txt", { method: "POST" }),
      env,
    );
    expect(post.status).toBe(405);
  });

  it("redirects the legacy /security.txt to the well-known path", async () => {
    const { env, asked } = envOf();
    const response = await worker.fetch(new Request("https://docs.example/security.txt"), env);
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("https://docs.example/.well-known/security.txt");
    expect(asked).toEqual([]);
  });
});
