/**
 * Stackra file contract:
 * Purpose: `DEV_SESSION_FILE`, where a member's running `stackra dev` records itself, relative to the member root:
 *          `.stackra/dev-session.json` (its process id, the member folder, its start time and the gateway port). The
 *          `stackra db` commands read it to confirm a live dev session of this very member (STA-3299, re-review N1).
 * Boundary: a path only. The file holds no secret, sits in the gitignored `.stackra/`, and is removed when `stackra dev`
 *           ends normally; a file left by a killed run names a dead process and reads as no session.
 * Runtime: node
 * Governing contract: STA-3299 (re-review N1); ADR 0091 (the generated `.stackra/` folder).
 */
import { join } from "node:path";

/** The dev session file, relative to the member root. */
export const DEV_SESSION_FILE = join(".stackra", "dev-session.json");
