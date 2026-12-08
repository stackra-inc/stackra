/**
 * Stackra file contract:
 * Purpose: `devReady(cwd, io, lane?)`, the quick doctor `stackra dev` runs before it starts anything: the mise tools,
 *          and for the members at or under `cwd` a running Docker engine (services) and free dev ports, those of the
 *          dev lane (`STACKRA_LANE`) the run will use, so lane 1 starts while lane 0 runs. `docker: false` leaves the
 *          Docker engine and the self-hosted runtime's shared gateway port out, for services that run on local workerd
 *          (STA-3294 Q10), each on its own port. Resolves false and
 *          prints the failures with their fixes when one fails, so dev stops early with a clear message. With no
 *          failure it resolves true and prints the warnings with their fixes first, such as a missing mise
 *          (STA-3765) or a node or pnpm whose version could not be checked (STA-3777).
 * Boundary: read-only checks (see `doctorChecks`); prints only failures, or warnings when nothing fails.
 * Runtime: node
 * Governing contract: STA-1952 spec FR-019; plan item A48 (the lane's own ports); STA-3765 and STA-3777 (mise optional).
 */
import { doctorChecks } from "#node/doctor/functions/doctor-checks.function";
import { readDoctorWorkspace } from "#node/doctor/functions/read-doctor-workspace.function";
import { renderDoctor } from "#node/doctor/functions/render-doctor.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";
import type { CliIo } from "#node/types/cli-io.type";

/**
 * Whether the machine is ready to serve the members at or under `cwd`.
 *
 * @param cwd - where `stackra dev` runs.
 * @param io - where the failures are printed.
 * @param lane - the dev lane whose ports are probed; 0 by default.
 * @param options - `docker: false` when the services run on local workerd, which needs no Docker engine and has no
 *                  shared gateway port.
 * @example
 * if (!(await devReady(cwd, io))) return 1;
 */
export async function devReady(
  cwd: string,
  io: CliIo,
  lane = 0,
  options: { readonly docker?: boolean } = {},
): Promise<boolean> {
  const root = workspaceRoot(cwd);
  const results = await doctorChecks(root, readDoctorWorkspace(root, cwd), {
    quick: true,
    lane,
    ...(options.docker === undefined ? {} : { docker: options.docker }),
  });
  const failing = results.filter((result) => result.status === "fail");
  if (failing.length === 0) {
    // A warning never stops dev, but it is said once before anything starts: a missing mise (STA-3765, STA-3777),
    // or an unsupported system (STA-2899).
    const warnings = results.filter((result) => result.status === "warn");
    if (warnings.length > 0)
      io.err(`stackra dev continues with a warning:\n${renderDoctor(warnings)}\n`);
    return true;
  }
  io.err(
    `stackra dev stopped before starting anything:\n${renderDoctor(failing)}\nRun \`stackra doctor\` for the full checklist.\n`,
  );
  return false;
}
