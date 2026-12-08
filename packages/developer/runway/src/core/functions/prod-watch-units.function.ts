/**
 * Stackra file contract:
 * Purpose: `prodWatchUnits(plan, options)`, the systemd user units of a production watch's timer (STA-3695; Tanel ran
 *          its watch as a systemd user timer on the build box): a oneshot service that runs `stackra prod-watch run
 *          --env <environment>` from the repository under the vault, and a timer that starts it every
 *          `plan.everyMinutes` (first run five minutes after boot, catching up a missed run). A host without systemd
 *          uses `plan.cron` in a scheduled CI workflow instead.
 * Boundary: pure; returns the file names and texts and writes nothing (`stackra prod-watch units` prints them). The run
 *           reads the tracker's key from the vault through `infisical run`, never from the unit or a file.
 * Runtime: isomorphic
 * Governing contract: ADR 0184; ADR 0173 (secrets come from the vault); STA-3695.
 */
import type { ProdWatchPlan } from "#core/types/prod-watch-plan.type";

/**
 * The timer and service units of `plan`.
 *
 * @param plan - the environment's production watch (`prodWatchPlan`).
 * @param options - the project name, the repository checkout the run starts in, and the vault folder of the run's
 *                  secrets (`/ops` by default).
 * @returns the unit name (without its suffix) and the two files' texts.
 * @example
 * const units = prodWatchUnits(plan, { project: "tanel", workingDirectory: "/home/build/tanel" });
 * // units.name === "tanel-prod-watch-production"; write units.service and units.timer under ~/.config/systemd/user/
 */
export function prodWatchUnits(
  plan: ProdWatchPlan,
  options: {
    readonly project: string;
    readonly workingDirectory: string;
    readonly vaultPath?: string;
  },
): { readonly name: string; readonly service: string; readonly timer: string } {
  const name = `${options.project}-prod-watch-${plan.environment}`;
  const vault = options.vaultPath ?? "/ops";
  const service = [
    "[Unit]",
    `Description=${options.project} production watch (${plan.environment}), a read-only Playwright smoke`,
    "",
    "[Service]",
    "Type=oneshot",
    `WorkingDirectory=${options.workingDirectory}`,
    `ExecStart=/usr/bin/env infisical run --env=${plan.environment} --path=${vault} -- pnpm exec stackra prod-watch run --env ${plan.environment}`,
    "",
  ].join("\n");
  const timer = [
    "[Unit]",
    `Description=Run ${name} every ${plan.everyMinutes} minutes`,
    "",
    "[Timer]",
    "OnBootSec=5min",
    `OnUnitActiveSec=${plan.everyMinutes}min`,
    "Persistent=true",
    "",
    "[Install]",
    "WantedBy=timers.target",
    "",
  ].join("\n");
  return { name, service, timer };
}
