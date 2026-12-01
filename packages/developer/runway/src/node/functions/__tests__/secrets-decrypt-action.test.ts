/**
 * Stackra file contract:
 * Purpose: tests of the shared `secrets-decrypt` action's Decrypt step (STA-2954): the step's own bash, read from
 *          `.github/actions/secrets-decrypt/action.yml`, runs with the Stackra registry blocked (fake `npm` and `npx`
 *          that record a call and fail, a dead proxy) and decrypts a scope from runway's source at this checkout
 *          through `decrypt-from-source.mjs`; it falls back to the registry only when the source cannot load, an
 *          explicit `runway-version` still uses the registry, and a refused decrypt fails without a registry call or
 *          a value in the output. Running the real source also keeps the decrypt closure (`decryptScope`,
 *          `exportToGithubEnv`) loadable without an install.
 * Boundary: test only; `sops` and `mise` are fakes in a temporary bin folder, so no Cloud KMS, network or install
 *           runs. The fake secret value never appears outside the GITHUB_ENV file and the mask line.
 * Runtime: node (vitest), bash
 * Governing contract: ADR 0525 (CI decrypts in place); ADR 0022 (test placement); STA-2954.
 */
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";
import { parse } from "yaml";

/** The repository root of this checkout. */
const ROOT = resolve(fileURLToPath(new URL(".", import.meta.url)), "../../../../../../..");

/** The action under test. */
const ACTION = join(ROOT, ".github/actions/secrets-decrypt");

/** The fake value the scope holds. */
const VALUE = "s3cr3t-value-2954";

/** The Decrypt step of action.yml: its env and its bash. */
function decryptStep(): { env: Record<string, string>; run: string } {
  const action = parse(readFileSync(join(ACTION, "action.yml"), "utf8")) as {
    runs: { steps: { name: string; env?: Record<string, string>; run?: string }[] };
  };
  const step = action.runs.steps.find((candidate) => candidate.name === "Decrypt");
  if (step?.run === undefined) throw new Error("action.yml has no Decrypt step");
  return { env: step.env ?? {}, run: step.run };
}

/** Writes an executable script. */
function script(path: string, body: string): void {
  writeFileSync(path, `#!/usr/bin/env bash\n${body}\n`);
  chmodSync(path, 0o755);
}

/**
 * Runs the Decrypt step in a temporary job: `sops` answers `{NAME: VALUE}` (or refuses with `sopsFails`), `mise`
 * installs nothing and points at this Node (or fails with `miseFails`), `npm`/`npx` record that the registry was
 * asked and fail.
 */
function runStep(options: {
  readonly inputs?: Readonly<Record<string, string>>;
  readonly miseFails?: boolean;
  readonly sopsFails?: boolean;
}) {
  const job = mkdtempSync(join(tmpdir(), "sta-2954-"));
  const bin = join(job, "bin");
  const temp = join(job, "runner-temp");
  const registryLog = join(job, "registry.log");
  const envFile = join(job, "github-env");
  mkdirSync(bin);
  mkdirSync(join(temp, "secrets/ci/build/registry"), { recursive: true });
  writeFileSync(
    join(temp, "secrets/ci/build/registry/STACKRA_REGISTRY_TOKEN.enc.yaml"),
    "sops: {}\n",
  );
  writeFileSync(envFile, "");
  script(
    join(bin, "sops"),
    options.sopsFails === true
      ? 'echo "Error: PermissionDenied on key projects/x" >&2; exit 1'
      : `name="$(basename "$4" .enc.yaml)"; printf '{"%s":"%s"}' "$name" "${VALUE}"`,
  );
  script(
    join(bin, "mise"),
    options.miseFails === true
      ? "exit 1"
      : `case "$1" in install) exit 0 ;; which) echo "${process.execPath}" ;; *) exit 1 ;; esac`,
  );
  for (const tool of ["npm", "npx"])
    script(join(bin, tool), `echo "${tool} $*" >> "${registryLog}"; exit 1`);
  const { env, run } = decryptStep();
  const inputs: Record<string, string> = {
    scope: "ci/build/registry",
    names: "",
    "runway-source": "auto",
    "runway-version": "",
    ...options.inputs,
  };
  const stepEnv: Record<string, string> = {};
  for (const [name, value] of Object.entries(env))
    stepEnv[name] = value.replaceAll(
      /\$\{\{\s*inputs\.([a-z-]+)\s*\}\}/g,
      (_, input: string) => inputs[input] ?? "",
    );
  const result = spawnSync("bash", ["-c", run], {
    cwd: job,
    encoding: "utf8",
    env: {
      PATH: `${bin}:/usr/local/bin:/usr/bin:/bin`,
      HOME: job,
      GITHUB_ACTION_PATH: ACTION,
      GITHUB_ENV: envFile,
      RUNNER_TEMP: temp,
      // Belt and braces: any HTTP client that ignored the fakes would hit a closed port.
      HTTPS_PROXY: "http://127.0.0.1:9",
      HTTP_PROXY: "http://127.0.0.1:9",
      npm_config_registry: "http://127.0.0.1:9/",
      ...stepEnv,
    },
  });
  return {
    status: result.status,
    output: `${result.stdout}${result.stderr}`,
    githubEnv: readFileSync(envFile, "utf8"),
    registryCalls: existsSync(registryLog) ? readFileSync(registryLog, "utf8") : "",
  };
}

describe("secrets-decrypt action without the Stackra registry", () => {
  it("decrypts from runway's source at this ref and never asks the registry", () => {
    const result = runStep({});
    expect(result.registryCalls).toBe("");
    expect(result.status).toBe(0);
    expect(result.githubEnv).toMatch(
      new RegExp(`^STACKRA_REGISTRY_TOKEN<<(runway_[0-9a-f]{32})\\n${VALUE}\\n\\1\\n$`),
    );
    expect(result.output).toContain("ci/build/registry: 1 exported (STACKRA_REGISTRY_TOKEN)");
    expect(result.output).toContain(`::add-mask::${VALUE}`);
    expect(result.output.replaceAll(`::add-mask::${VALUE}`, "")).not.toContain(VALUE);
  });

  it("passes names through and refuses one the scope does not hold, without the registry", () => {
    const result = runStep({ inputs: { names: "NOT_THERE" } });
    expect(result.status).toBe(1);
    expect(result.output).toContain("ci/build/registry has no NOT_THERE");
    expect(result.registryCalls).toBe("");
    expect(result.githubEnv).toBe("");
  });

  it("fails a refused decrypt with a value-free message and does not retry through the registry", () => {
    const result = runStep({ sopsFails: true });
    expect(result.status).toBe(1);
    expect(result.output).toContain("this job's identity may not decrypt ci/build/registry");
    expect(result.output).not.toContain("projects/x");
    expect(result.registryCalls).toBe("");
  });

  it("falls back to the registry only when the source cannot load", () => {
    const result = runStep({ miseFails: true });
    expect(result.output).toContain("falling back to the Stackra registry");
    expect(result.registryCalls).toMatch(/^npm view /m);
    expect(result.status).not.toBe(0);
  });

  it("uses the registry for an explicit runway-version or runway-source: registry", () => {
    const pinned = runStep({ inputs: { "runway-version": "0.33.1" } });
    expect(pinned.registryCalls).toContain("npx --yes");
    expect(pinned.registryCalls).toContain("@stackra/runway@0.33.1");
    const registry = runStep({ inputs: { "runway-source": "registry" } });
    expect(registry.registryCalls).toMatch(/^npm view /m);
  });

  it("refuses an unknown runway-source", () => {
    const result = runStep({ inputs: { "runway-source": "mirror" } });
    expect(result.status).toBe(1);
    expect(result.output).toContain("runway-source must be auto or registry");
    expect(result.registryCalls).toBe("");
  });
});
