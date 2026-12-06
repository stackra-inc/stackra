/**
 * Stackra file contract:
 * Purpose: `SKILLS_RUNTIME_TARGET_RENAME_CODEMOD`, 0.34.0: the skill `backend-gen-and-encore-target` is renamed `backend-gen-and-runtime-target`.
 * Boundary: data only; a note with the manual step (`stackra gen` runs last in every upgrade).
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0013 (decision 5); STA-145; changeset skills-runtime-target-rename (2f1e2c2).
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** A shipped skill is renamed. */
export const SKILLS_RUNTIME_TARGET_RENAME_CODEMOD: UpgradeCodemod = {
  id: "skills-runtime-target-rename",
  version: "0.34.0",
  title: "The skill backend-gen-and-encore-target is renamed backend-gen-and-runtime-target",
  note: "@stackra/skills ships backend-gen-and-runtime-target in place of backend-gen-and-encore-target, and the old name is no longer shipped. Update every reference to the old name: an assistant's skill list, a stackra://skills/ URI, a document that links it.",
  source: "2f1e2c2",
};
