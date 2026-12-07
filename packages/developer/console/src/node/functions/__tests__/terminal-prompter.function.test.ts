/**
 * Stackra file contract:
 * Purpose: proves `terminalPrompter` settles on every exit: an answer typed on the keyboard resolves and puts the
 *          terminal back (raw mode, listeners); an input that ends while a prompt waits rejects with
 *          `PromptInputClosedError` (a `UsageError`, exit 2), shows the cursor again and leaves the dead terminal's
 *          mode alone; an input that has already ended rejects before the terminal is touched (STA-3462, R13).
 * Boundary: unit test; the terminal is a `PassThrough` with a recorded `setRawMode`, the keys are typed bytes.
 * Runtime: node
 * Governing contract: STA-1730 spec FR-024 and FR-025; ADR 0022 (test placement).
 */
import { PassThrough } from "node:stream";

import { SYMBOLS } from "#core/constants/symbols.constant";
import { PromptInputClosedError } from "#core/errors/prompt-input-closed.error";
import { UsageError } from "#core/errors/usage.error";
import { createPainter } from "#core/functions/create-painter.function";
import { terminalPrompter } from "#node/functions/terminal-prompter.function";

/** How the prompts are drawn: no colour, Unicode symbols, logical text order. */
const PAINT = {
  painter: createPainter(0, "#647384"),
  symbols: SYMBOLS.unicode,
  bidi: (text: string) => text,
};

/** The events a prompt listens to on its input besides key presses. */
const CLOSING = ["end", "close", "error"] as const;

/** A fake terminal: the input records each raw mode it is set to, the output keeps what was drawn. */
function terminal() {
  const stream = new PassThrough();
  const modes: boolean[] = [];
  const input = Object.assign(stream, {
    isRaw: false,
    setRawMode: (flag: boolean) => {
      modes.push(flag);
      return stream;
    },
  }) as unknown as NodeJS.ReadStream;
  const output = new PassThrough();
  const drawn: string[] = [];
  output.on("data", (chunk: Buffer) => drawn.push(chunk.toString()));
  return {
    input,
    modes,
    drawn,
    prompter: terminalPrompter(input, output as unknown as NodeJS.WriteStream)(PAINT),
  };
}

describe("terminalPrompter", () => {
  it("resolves a typed answer and puts the terminal back, with no listener left", async () => {
    const { input, modes, prompter } = terminal();
    const before = CLOSING.map((event) => input.listenerCount(event));
    const asked = prompter.ask({ kind: "text", message: "Name?" });
    input.write("acme\r");
    await expect(asked).resolves.toBe("acme");
    // Raw mode on while it asks, back to the mode it found afterwards.
    expect(modes).toEqual([true, false]);
    expect(CLOSING.map((event) => input.listenerCount(event))).toEqual(before);
  });

  it("rejects with PromptInputClosedError when the input ends while a prompt waits (R13)", async () => {
    const { input, modes, drawn, prompter } = terminal();
    const asked = prompter.ask({ kind: "text", message: "What is the app called?" });
    input.end();
    const failure = await asked.catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(PromptInputClosedError);
    // A usage error, so the run exits 2 with the line, not 13 with Node's unsettled-await warning.
    expect(failure).toBeInstanceOf(UsageError);
    expect((failure as Error).message).toBe(
      'No answer to "What is the app called?": the input closed',
    );
    // The cursor it hid is shown again; the terminal that went away keeps its mode (nothing to restore it on).
    expect(drawn.join("")).toContain("\u001B[?25h");
    expect(modes).toEqual([true]);
  });

  it("rejects at once, without touching the terminal, when the input has already ended", async () => {
    const { input, modes, drawn, prompter } = terminal();
    input.end();
    input.resume();
    await new Promise((resolve) => {
      input.once("end", resolve);
    });
    await expect(prompter.ask({ kind: "confirm", message: "Install?" })).rejects.toBeInstanceOf(
      PromptInputClosedError,
    );
    expect(modes).toEqual([]);
    expect(drawn).toEqual([]);
  });
});
