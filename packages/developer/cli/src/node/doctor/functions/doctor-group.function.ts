/**
 * Stackra file contract:
 * Purpose: `doctorGroup(name)`, the checklist heading of a doctor check: Machine, Tools, Repo, Registries or Accounts.
 * Boundary: pure; a check the table does not name sits under Machine. The engine's rows carry its pinned version in
 *           their name, so they are matched by prefix: the delivered engine under Tools, the app's pin under Repo, and
 *           other engines and the daemon port under Machine (STA-3270).
 * Runtime: node
 * Governing contract: ADR 0027 (CLI tools pinned in mise); STA-1966 spec FR-009; plan item A48 (the runtime row's
 *                     neutral name); STA-2900 (the Stackra scope mapping rows).
 */

import type { DoctorGroup } from "#node/doctor/types/doctor-group.type";

/** The checks that sit under a heading other than Machine, by name. */
const GROUPS: Readonly<Record<string, DoctorGroup>> = {
  "engine pin in package.json": "Repo",
  "pulumi CLI": "Tools",
  "claude CLI": "Tools",
  "opencode CLI": "Tools",
  "sops CLI": "Tools",
  "Xcode command-line tools": "Tools",
  "iOS simulator": "Tools",
  "pnpm install done": "Repo",
  "root runway current": "Repo",
  "Worker smoke checks": "Repo",
  "agents:check clean": "Repo",
  ".mcp.json present": "Repo",
  "secrets checkout": "Repo",
  "@stackra registry readable": "Registries",
  "@figentra registry readable": "Registries",
  "@stackra scope mapped": "Registries",
  "@stackra-pro scope mapped": "Registries",
  "GitHub CLI signed in": "Accounts",
  "Google login for sops": "Accounts",
  "aws bedrock profile": "Accounts",
};

/**
 * The heading a check sits under.
 *
 * @param name - the check's name.
 * @example
 * doctorGroup("Docker engine running"); // "Machine"
 */
export function doctorGroup(name: string): DoctorGroup {
  if (name.startsWith("engine (pinned ")) return "Tools";
  return GROUPS[name] ?? "Machine";
}
