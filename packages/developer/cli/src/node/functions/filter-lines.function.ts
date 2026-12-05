/**
 * Stackra file contract:
 * Purpose: `filterLines(write, filter, idleMs?)`, a line splitter between one piped output stream of a tool and the
 *          CLI's io: every complete line goes through `filter` and is written with its own line ending (`\n` or
 *          `\r\n`) when the filter keeps or replaces it. A trailing text with no line ending that sits for `idleMs`
 *          (a prompt waiting for an answer) is written as it is, unfiltered, so nothing interactive is held back;
 *          `end()` puts the last unfinished line through the filter.
 * Boundary: pure apart from one timer per waiting partial line, which never keeps the process alive. Writes only
 *           through `write`; never drops text the filter did not drop.
 * Runtime: node
 * Governing contract: ADR 0295 (decision 5); plan item A48 (2026-12-04 amendment, step C: errors and logs pass
 *                     untouched).
 */
import type { ToolOutputFilter } from "#node/types/tool-output-filter.type";

/** How long a partial line may wait for its line ending before it is written as it is. */
const PARTIAL_LINE_IDLE_MS = 100;

/**
 * A splitter that writes the lines `filter` keeps.
 *
 * @param write - where kept lines go (`io.out` or `io.err`).
 * @param filter - decides each complete line.
 * @param idleMs - how long a partial line waits before it is written unfiltered.
 * @example
 * const lines = filterLines(io.out, (line) => (line.includes("noise") ? undefined : line));
 * child.stdout.on("data", lines.push).on("end", lines.end);
 */
export function filterLines(
  write: (text: string) => void,
  filter: ToolOutputFilter,
  idleMs: number = PARTIAL_LINE_IDLE_MS,
): { readonly push: (chunk: string) => void; readonly end: () => void } {
  let pending = "";
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** Writes what the filter makes of `line`, followed by `ending`. */
  const emit = (line: string, ending: string): void => {
    const kept = filter(line);
    if (kept !== undefined) write(`${kept}${ending}`);
  };

  /** Writes a partial line that waited too long as it is: a prompt must reach the person who answers it. */
  const flushPartial = (): void => {
    timer = undefined;
    if (pending === "") return;
    write(pending);
    pending = "";
  };

  return {
    push(chunk) {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      pending += chunk;
      for (let at = pending.indexOf("\n"); at !== -1; at = pending.indexOf("\n")) {
        const raw = pending.slice(0, at);
        pending = pending.slice(at + 1);
        // A `\r\n` ending stays `\r\n`; the filter sees the line without either character.
        if (raw.endsWith("\r")) emit(raw.slice(0, -1), "\r\n");
        else emit(raw, "\n");
      }
      if (pending !== "") {
        timer = setTimeout(flushPartial, idleMs);
        // The tool's own pipes keep the process alive while it runs; this timer must never do so on its own.
        timer.unref();
      }
    },
    end() {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      if (pending !== "") emit(pending, "");
      pending = "";
    },
  };
}
