/**
 * Stackra file contract:
 * Purpose: `RUNWAY_WORKER_VERSION_PROOF_CODEMOD`, 0.34.0: a Worker deploy proves which version answered its smoke, so a Worker without a smoke
 *          check or a version proof fails every deploy.
 * Boundary: data only; a note with the manual step (`stackra gen` runs last in every upgrade).
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0013 (decision 5); STA-145; changeset workers-smoke-version-proof (c4a19e8).
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** A Worker deploy proves which version answered its smoke. */
export const RUNWAY_WORKER_VERSION_PROOF_CODEMOD: UpgradeCodemod = {
  id: "runway-worker-version-proof",
  version: "0.34.0",
  title: "A Worker deploy needs a smoke check and a version proof on every member",
  note: 'Before you deploy a Worker on this release: give every member under targets.cloudflare-workers.members at least one smoke check (a member with none is refused before anything ships), and make every Worker name its version: a version_metadata binding (CF_VERSION_METADATA) with its id sent in x-stackra-version on every answer, or, for an assets-only Worker, a script that answers only GET /-/version with { "version": "<id>" } and the same header (run_worker_first: ["/-/version"]) and versionProof: route on the member. A smoke answer that names no version, or another version, fails the step.',
  source: "c4a19e8, STA-2786",
};
