/**
 * Stackra file contract:
 * Purpose: `vaultNamesOf(text)`, the secret names in a vault names file (the input of `runway secrets store-check
 *          --names`): one per line, blank lines and `#` comments skipped, a Windows line end removed.
 * Boundary: pure; names only. Nothing else is trimmed, so `name.` and `name ` stay as the vault holds them and fail
 *           the Secrets Store name rule instead of being silently repaired (STA-3698).
 * Runtime: node
 * Governing contract: ADR 0542 (decision 8); STA-3698.
 */

/**
 * The names in a vault names file.
 *
 * @example
 * vaultNamesOf("# tanel-prod\nops_staff_emails\nreview_code.\n"); // ["ops_staff_emails", "review_code."]
 */
export function vaultNamesOf(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.replace(/\r$/, ""))
    .filter((line) => line.trim() !== "" && !line.trimStart().startsWith("#"));
}
