/**
 * Stackra file contract:
 * Purpose: `LIST_FOLDER_SCRIPT`, the POSIX `sh` script the container `SandboxHost` drivers run to list one folder in a
 *          sandbox: one `<kind>\t<size>\t<path>` line per entry (`d` or `f`), hidden entries included, and exit 2 when
 *          the folder does not exist. `parseFolderListing` reads its output.
 * Boundary: data only. It runs as `sh -c LIST_FOLDER_SCRIPT sh <folder>`, so the folder is `$1`, never interpolated
 *           into the script. It uses only `sh`, `test` and `wc`, which every image has (no GNU `find -printf`).
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 2: files).
 */

/** Lists `$1` one level deep. */
export const LIST_FOLDER_SCRIPT = [
  '[ -d "$1" ] || exit 2',
  'for f in "$1"/* "$1"/.[!.]* "$1"/..?*; do',
  '  [ -e "$f" ] || [ -L "$f" ] || continue',
  '  if [ -d "$f" ]; then printf "d\\t0\\t%s\\n" "$f"; else printf "f\\t%s\\t%s\\n" "$(wc -c < "$f" | tr -d " ")" "$f"; fi',
  "done",
].join("\n");
