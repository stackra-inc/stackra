/**
 * Stackra file contract:
 * Purpose: `writeFileCommands(path, bytes)`, the shell lines that write a file inside a sandbox whose provider only runs
 *          commands (Daytona): one that creates the folder and empties the file, then one per 48 KiB of the file that
 *          appends that slice through `base64 -d`, so no line passes the shell's argument limit.
 * Boundary: pure. The path travels as `$1` of `sh -c`, never interpolated; the base64 alphabet needs no quoting.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 2: files).
 */
import { bytesBase64 } from "#core/functions/bytes-base64.function";
import { shellQuote } from "#core/functions/shell-quote.function";

/** The bytes per appended slice (a multiple of 3, so each slice is whole base64). */
const SLICE = 48 * 1024;

/**
 * The commands that write `bytes` to `path`.
 *
 * @example
 * writeFileCommands("/workspace/a.txt", new TextEncoder().encode("hi"));
 * // ["'sh' '-c' 'mkdir -p \"$(dirname \"$1\")\" && : > \"$1\"' 'sh' '/workspace/a.txt'", "'sh' '-c' …"]
 */
export function writeFileCommands(path: string, bytes: Uint8Array): string[] {
  const lines = [shellQuote(["sh", "-c", 'mkdir -p "$(dirname "$1")" && : > "$1"', "sh", path])];
  for (let start = 0; start < bytes.byteLength; start += SLICE) {
    const slice = bytesBase64(bytes.subarray(start, start + SLICE));
    lines.push(shellQuote(["sh", "-c", `printf %s "$2" | base64 -d >> "$1"`, "sh", path, slice]));
  }
  return lines;
}
