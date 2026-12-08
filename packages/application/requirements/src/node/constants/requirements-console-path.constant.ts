/**
 * Stackra file contract:
 * Purpose: `REQUIREMENTS_CONSOLE_PATH`, the console path of the Requirements Center page, which reminders and the
 *          mobile job's refusal link to (`?item=<id>` opens one requirement's steps drawer).
 * Boundary: data only; the console page mounts at this path.
 * Runtime: node
 * Governing contract: STA-3735.
 */

/** The page's path in the member's console. */
export const REQUIREMENTS_CONSOLE_PATH = "/requirements";
