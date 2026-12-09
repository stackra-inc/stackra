/**
 * Stackra file contract:
 * Purpose: `devStoreSecrets(root, names, held, random?)`, the dev values of the secrets a local Workers run binds from
 *          the Secrets Store on Cloudflare and that a package preset generates (Runway's `WORKERS_PACKAGE_PRESETS`: the
 *          `secret` KeyProvider's root key `STACKRA_TENANT_ROOT_KEYS`, `r1:<32 random bytes, base64url>`, STA-3671).
 *          Local workerd has no Secrets Store holding them, so `stackra dev` writes them into `.dev.vars`, which
 *          `@stackra/app/worker` reads for a Secrets Store ref on a developer machine only. A value the workspace's
 *          dev-secrets file (`DEV_SECRETS_FILE`) holds is used; a missing one is generated in the preset's form and
 *          saved there, so the next run opens what this one sealed (PGlite keeps the wrapped keys between runs).
 * Boundary: only the names gen's facts list (`names`: the Worker reads them), that a preset generates and that `held`
 *           (the run's other dev variables) does not already carry; a secret no preset generates is left to
 *           `stackra dev secrets init` as before. Writes the dev-secrets file with mode 0600 when it adds a value,
 *           keeping every other entry; never prints or returns a value anywhere but the answer.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 1 and 11: local workerd dev); ADR 0525 (amendment of 2026-11-10: dev
 *                     secrets); ADR 0188 (amendment of 2026-12-08); STA-3671.
 */
import { randomBytes } from "node:crypto";
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { WORKERS_PACKAGE_PRESETS } from "@stackra/runway";

import { DEV_SECRETS_FILE } from "#node/dev-secrets/constants/dev-secrets-file.constant";
import { readDevSecrets } from "#node/dev-secrets/functions/read-dev-secrets.function";

/** The placeholder of a preset's dev value form: 32 random bytes, base64url. */
const RANDOM = "{random}";

/** 32 random bytes, base64url: the default random source. */
const randomKey = (): string => randomBytes(32).toString("base64url");

/**
 * The dev values of the preset secrets the Worker reads and the run does not carry yet.
 *
 * @param root - the workspace root, which holds the dev-secrets file.
 * @param names - the secret names gen's facts list for the service (`facts.secrets`).
 * @param held - the dev variables the run already has (its dev secrets and sign-in variables).
 * @param random - the random source of a generated value; 32 random bytes, base64url, by default.
 * @returns each such secret's dev value, by name; `{}` when there is none.
 * @throws Error when the dev-secrets file is not a JSON object of strings (`readDevSecrets`).
 * @example
 * const vars = { ...secrets, ...issuer, ...devStoreSecrets(root, facts.secrets, { ...secrets, ...issuer }) };
 * // { …, STACKRA_TENANT_ROOT_KEYS: "r1:…" } when the service runs the secret KeyProvider
 */
export function devStoreSecrets(
  root: string,
  names: readonly string[],
  held: Readonly<Record<string, string>>,
  random: () => string = randomKey,
): Readonly<Record<string, string>> {
  const forms = new Map(
    Object.values(WORKERS_PACKAGE_PRESETS).flatMap((preset) => Object.entries(preset.secrets)),
  );
  const wanted = names.filter((name) => forms.has(name) && !Object.hasOwn(held, name));
  if (wanted.length === 0) return {};
  const file = join(root, DEV_SECRETS_FILE);
  const saved: Record<string, string> = { ...readDevSecrets(file) };
  const values: Record<string, string> = {};
  let added = false;
  for (const name of wanted) {
    let value = saved[name];
    if (value === undefined) {
      // every placeholder its own random value, so a form naming two keys never repeats one
      value = (forms.get(name) ?? RANDOM).replaceAll(RANDOM, () => random());
      saved[name] = value;
      added = true;
    }
    values[name] = value;
  }
  if (added) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify(saved, null, 2)}\n`, { mode: 0o600 });
    // the mode of writeFileSync applies only to a new file
    chmodSync(file, 0o600);
  }
  return values;
}
