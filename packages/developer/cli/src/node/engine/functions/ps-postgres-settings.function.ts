/**
 * Stackra file contract:
 * Purpose: `psPostgresSettings(output)`, the engine's external Postgres settings (`ENGINE_POSTGRES_SETTINGS`) read from
 *          one line of macOS `ps -ww -E -o command=` output, which prints the command and then the environment as
 *          space-separated `NAME=value` items. Each of the four names counts only at a variable boundary (the start of
 *          the line or after a space), and its value runs up to the next item, which is any space-preceded run of
 *          characters without a space or `=` followed by `=`. So a neighbour whose name is not a plain identifier
 *          (`BASH_FUNC_x%%=() { … }`) still ends the value before it and never bleeds into it (STA-3294 review N2),
 *          while a value with plain spaces (`two words pw`) is kept whole (review L1).
 * Boundary: pure; only the four names are kept, every other item is dropped unread. A value that itself holds
 *           ` <word>=` is cut there, which only ever makes the settings differ, so the caller refuses (fails closed).
 * Runtime: node
 * Governing contract: STA-3294 (question 10, risk R2; review L1, N2).
 */
import { ENGINE_POSTGRES_SETTINGS } from "#node/dev-postgres/constants/engine-postgres-settings.constant";

/** One of the four settings at a variable boundary, its value up to the next ` <name>=` item or the line's end. */
const SETTING = new RegExp(
  `(?:^|\\s)(${ENGINE_POSTGRES_SETTINGS.join("|")})=(.*?)(?=\\s[^\\s=]+=|$)`,
  "gs",
);

/**
 * The four settings in one `ps -E` line.
 *
 * @param output - the `ps -ww -E -o command=` line of one process.
 * @returns the settings found, by name (`{}` for none).
 * @example
 * psPostgresSettings("encore daemon -f HOME=/u ENCORE_SQLDB_HOST=127.0.0.1:5432");
 * // { ENCORE_SQLDB_HOST: "127.0.0.1:5432" }
 */
export function psPostgresSettings(output: string): Record<string, string> {
  const settings: Record<string, string> = {};
  for (const match of output.trimEnd().matchAll(SETTING))
    if (match[1] !== undefined) settings[match[1]] = match[2] ?? "";
  return settings;
}
