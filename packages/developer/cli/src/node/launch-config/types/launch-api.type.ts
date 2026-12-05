/**
 * Stackra file contract:
 * Purpose: `LaunchApi`, the app's API dev server as the launch file needs it: every service behind the gateway port
 *          of the root runway's `dev` environment, started by the app's own dev command.
 * Boundary: type only; `readLaunchInputs` builds it, `renderLaunchConfig` reads it.
 * Runtime: node
 * Governing contract: ADR 0296 (decision 1); STA-2081; STA-2877 plan item A24 (a services-only app's launch file).
 */

/** The API server the launch file starts. */
export type LaunchApi = {
  /** The configuration's name, `<project>-api` from the root runway's `project`. */
  readonly name: string;

  /** The root runway's `environments.dev.infra.gateway.port`, where `stackra dev` serves every service. */
  readonly port: number;
};
