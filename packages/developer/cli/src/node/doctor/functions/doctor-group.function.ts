/**
 * Stackra file contract:
 * Purpose: `doctorGroup(name)`, the checklist heading of a doctor check: Machine, Tools, Repo, Registries, Accounts or
 *          Brand (the app asset kit's `brand: <family>` rows).
 * Boundary: pure; a check the table does not name sits under Machine. The engine's rows carry its pinned version in
 *           their name, so they are matched by prefix: the delivered engine under Tools, the app's pin under Repo, and
 *           other engines and the daemon port under Machine (STA-3270).
 * Runtime: node
 * Governing contract: ADR 0027 (CLI tools pinned in mise); STA-1966 spec FR-009; plan item A48 (the runtime row's
 *                     neutral name).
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
  "agents:check clean": "Repo",
  ".mcp.json present": "Repo",
  "secrets checkout": "Repo",
  "@stackra registry readable": "Registries",
  "@figentra registry readable": "Registries",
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
  // The app asset kit's rows are named `brand: <family>` (and `brand: brand.yaml`).
  if (name.startsWith("brand: ")) return "Brand";
  return GROUPS[name] ?? "Machine";
}
