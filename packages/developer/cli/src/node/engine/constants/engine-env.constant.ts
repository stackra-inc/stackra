/**
 * Stackra file contract:
 * Purpose: `ENGINE_ENV`, the variables every engine process Stackra starts gets on top of its environment: the
 *          vendor's documented telemetry switch, set to off (questionnaire V6: "nothing sets" it before 0.34.0).
 * Boundary: data only. It never sets `XDG_CACHE_HOME` or any other folder for the engine: a second private cache
 *           starts a second daemon, which loses the local database cluster (questionnaire W, "one daemon per machine").
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, ruling 6 (telemetry off) and step 5 (V6).
 */

/** Added to every engine process's environment. */
export const ENGINE_ENV: Readonly<Record<string, string>> = {
  DISABLE_ENCORE_TELEMETRY: "1",
};
