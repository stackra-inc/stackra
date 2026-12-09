/**
 * Stackra file contract:
 * Purpose: `COMPOSE_HOST_SCRIPTS`, the POSIX shell scripts a Compose deploy runs on its host over SSH (STA-3273), each as
 *          `sh -c <script> sh <argument>…`, so every path and name reaches the script as a positional argument and is
 *          never spliced into its text:
 *          - `guard`: refuses a host whose project folder is missing or not writable (the owner makes it, the deploy
 *            never does), then takes the environment's deploy lock (a `mkdir`, atomic) and prints `taken`, or prints
 *            `held <holder>` when another deploy holds it;
 *          - `unlock`: removes the lock folder;
 *          - `read`: prints, for each file, the record separator then `y` and its bytes, or `n` when it is absent;
 *          - `mirror`: unpacks the tar on its standard input into a new folder beside the Compose folder, then, for each
 *            mirrored name, removes the host's copy and moves the new one in, so a cut transfer changes nothing and a
 *            file the deploy no longer has goes; the secrets file is never named, so it stays;
 *          - `replace`: replaces the build folder with the tar on its standard input;
 *          - `identity`: prints the SSH user's `<uid>:<gid>`, which the install container runs as;
 *          - `secrets`: prints `missing` or `unreadable` for the secrets file, else `mode <octal>` and one `name <NAME>`
 *            per `NAME=` line, never a value;
 *          - `write`: writes its standard input to the secrets file, created 0600 beside it and renamed over it.
 * Boundary: text only; a POSIX `sh` on a Linux host (`stat -c` and `mktemp -d` are GNU and BusyBox). The output of each
 *           is parsed by a marker, so a line the login shell prints first is ignored. No script prints a secret value.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 3); ADR 0173 (no secret is an argument, none is printed); STA-3273.
 */

/** The scripts, joined into one line each by newlines. */
export const COMPOSE_HOST_SCRIPTS = Object.freeze({
  /** `sh -c guard sh <directory> <environment folder> <lock folder> <holder file> <holder>` */
  guard: [
    'if [ ! -d "$1" ] || [ ! -w "$1" ]; then echo nobase; exit 0; fi',
    'mkdir -p "$2" || exit 1',
    'if mkdir "$3" 2>/dev/null; then printf "%s\\n" "$5" > "$4" && echo taken',
    'else printf "held "; cat "$4" 2>/dev/null || echo "an unknown deploy"; fi',
  ].join("\n"),
  /** `sh -c unlock sh <lock folder>` */
  unlock: 'rm -rf "$1"',
  /** `sh -c read sh <file>…` */
  read: [
    "for f do",
    "  printf '\\036'",
    '  if [ -f "$f" ]; then printf y; cat "$f" || exit 1; else printf n; fi',
    "done",
  ].join("\n"),
  /** `sh -c mirror sh <compose folder> <name>…`, the tar on standard input */
  mirror: [
    "set -e",
    'dir=$1; shift; mkdir -p "$dir"',
    'tmp=$(mktemp -d "$dir/.mirror.XXXXXX")',
    "trap 'rm -rf \"$tmp\"' EXIT",
    'tar -x -o -f - -C "$tmp"',
    'for n do rm -rf "${dir:?}/$n"; if [ -e "$tmp/$n" ]; then mv "$tmp/$n" "$dir/$n"; fi; done',
  ].join("\n"),
  /** `sh -c replace sh <build folder>`, the tar on standard input */
  replace: ["set -e", 'rm -rf "${1:?}"', 'mkdir -p "$1"', 'tar -x -o -f - -C "$1"'].join("\n"),
  /** `sh -c identity sh` */
  identity: 'printf "%s:%s\\n" "$(id -u)" "$(id -g)"',
  /** `sh -c secrets sh <secrets file>` */
  secrets: [
    'if [ ! -f "$1" ]; then echo missing; exit 0; fi',
    'if [ ! -r "$1" ]; then echo unreadable; exit 0; fi',
    'echo "mode $(stat -c %a "$1")"',
    "sed -n 's/^\\([A-Za-z_][A-Za-z0-9_]*\\)=.*/name \\1/p' \"$1\"",
  ].join("\n"),
  /** `sh -c write sh <compose folder> <secrets file name>`, the file's text on standard input */
  write: [
    "set -e",
    'mkdir -p "$1"; umask 077',
    'tmp=$(mktemp "$1/.secrets.XXXXXX")',
    "trap 'rm -f \"$tmp\"' EXIT",
    'cat > "$tmp"; chmod 600 "$tmp"; mv -f "$tmp" "$1/$2"',
  ].join("\n"),
});
