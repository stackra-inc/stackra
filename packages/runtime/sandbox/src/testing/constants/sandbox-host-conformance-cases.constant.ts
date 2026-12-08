/**
 * Stackra file contract:
 * Purpose: `SANDBOX_HOST_CONFORMANCE_CASES`, the ids of the `SandboxHost` conformance cases in run order, each with
 *          the rule it proves (ADR 0543 decisions 2 to 5).
 * Boundary: data only; `runSandboxHostConformance` runs them, `options.skip` names the ones a driver cannot meet.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (Enforcement); ADR 0142.
 */

/** The cases, by id, with what each proves. */
export const SANDBOX_HOST_CONFORMANCE_CASES = [
  { id: "host.egress-required", rule: "create refuses a spec that names no egress gateway" },
  {
    id: "host.exec",
    rule: "exec runs an argument vector, streams its output and returns exit code 0",
  },
  {
    id: "host.exit-code",
    rule: "a failing command is a result with a non-zero exit code, not a rejection",
  },
  { id: "host.timeout", rule: "a command past its time limit is killed and reported as timed out" },
  {
    id: "host.files",
    rule: "a written file reads back the same, lists under its folder and is seen by exec",
  },
  { id: "host.missing-file", rule: "reading a file that does not exist is sandbox_host_not_found" },
  {
    id: "host.isolation",
    rule: "one sandbox never sees another's files, nor another tenant's sandbox by its ref",
  },
  { id: "host.expose", rule: "expose answers the port and an upstream address" },
  {
    id: "host.snapshot",
    rule: "a snapshot restores into a new sandbox of the same tenant, never another's",
  },
  {
    id: "host.no-direct-network",
    rule: "a command cannot reach the internet except through the egress gateway",
  },
  {
    id: "host.destroy",
    rule: "a destroyed sandbox is not found, and destroying it again does nothing",
  },
] as const;
