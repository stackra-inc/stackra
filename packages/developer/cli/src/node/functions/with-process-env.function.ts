/**
 * Stackra file contract:
 * Purpose: `withProcessEnv(overlay, work)`, runs `work` with `overlay` set on `process.env` and puts every touched
 *          variable back as it was when `work` ends, settled or thrown. It is how an in-process runner that reads its
 *          connection from the environment only (`directDatabaseUrl()` in `@stackra/database/node`, never an argument,
 *          ADR 0473) gets the dev database address `devDatabaseAddress` found.
 * Boundary: changes `process.env` for the duration of `work` only; an empty overlay changes nothing. The values are
 *           never logged here. A variable that was unset before is deleted again, not left as an empty string.
 * Runtime: node
 * Governing contract: STA-3299; ADR 0473 (decision 3: the connection comes from the environment).
 */

/**
 * Runs `work` with `overlay` in the process environment.
 *
 * @param overlay - the variables to set while `work` runs.
 * @param work - the work that reads them.
 * @returns what `work` resolved with.
 * @example
 * await withProcessEnv({ DATABASE_URL: url }, () => runner.migrate({ cwd, environment: "dev" }));
 */
export async function withProcessEnv<T>(
  overlay: Readonly<Record<string, string>>,
  work: () => Promise<T>,
): Promise<T> {
  // What each touched variable held before, so it can be restored exactly (undefined: it was not set).
  const before = Object.keys(overlay).map((name) => [name, process.env[name]] as const);
  Object.assign(process.env, overlay);
  try {
    return await work();
  } finally {
    for (const [name, value] of before) {
      // `process.env.X = undefined` would store the string "undefined", so an unset variable is deleted.
      if (value === undefined) Reflect.deleteProperty(process.env, name);
      else process.env[name] = value;
    }
  }
}
