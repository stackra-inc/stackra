/**
 * Stackra file contract:
 * Purpose: `clackPrompter(input, output)`, the interactive default `Prompter`: each request asked with Clack (text,
 *          password, confirm, select, multiselect, and search as an autocomplete), its default preselected, its
 *          `validate` kept until it passes, and a cancel (Ctrl-C, Escape) thrown as `PromptCancelledError`. Each
 *          prompt races the input's end: an input that ends, closes or fails before the answer (a terminal that went
 *          away, a script with too few answers) throws `PromptInputClosedError`, which exits 2, instead of leaving a
 *          promise no event can settle, which Node ends with exit 13 and "unsettled top-level await" (STA-3462, R13).
 * Boundary: node only; reads and writes the given streams. `nodePorts()` uses it while the run is interactive; the
 *           kernel never asks without a terminal.
 * Runtime: node
 * Governing contract: STA-1966 spec FR-005; ADR 0506 (amendment of 2026-11-02, decision 2).
 */
import type { Readable, Writable } from "node:stream";

import {
  autocomplete,
  confirm,
  isCancel,
  multiselect,
  password,
  select,
  text,
} from "@clack/prompts";

import type { PromptAnswer } from "#contracts/types/prompt-answer.type";
import type { PromptRequest } from "#contracts/types/prompt-request.type";
import type { Prompter } from "#contracts/types/prompter.type";
import { PromptCancelledError } from "#core/errors/prompt-cancelled.error";
import { PromptInputClosedError } from "#core/errors/prompt-input-closed.error";

/** Throws when the Operator cancelled, else returns the answer. */
function answered<T>(message: string, value: T): Exclude<T, symbol> {
  if (isCancel(value)) throw new PromptCancelledError(message);
  return value as Exclude<T, symbol>;
}

/** The escape sequence that shows the cursor again, which a Clack prompt hides while it asks. */
const SHOW_CURSOR = "\u001B[?25h";

/** Removes nothing: the `stop` of an input that had already ended, so no listener was added. */
const NO_LISTENERS = (): void => undefined;

/**
 * Resolves `prompt`, or rejects with `PromptInputClosedError` when `input` ends, closes or fails first; an input that
 * has already ended rejects at once. The listeners are removed however it settles, so a run that asks many questions
 * adds none that outlive their prompt.
 *
 * @param input - the stream the prompt reads.
 * @param output - where the prompt draws; the cursor it hid is shown again when the input closes.
 * @param message - the prompt's question, named in the error.
 * @param prompt - the Clack prompt, already asking.
 */
async function untilInputCloses<T>(
  input: Readable,
  output: Writable,
  message: string,
  prompt: Promise<T>,
): Promise<T> {
  // Removes the listeners; nothing to remove when the input had already ended.
  let stop: () => void = NO_LISTENERS;
  const closed = new Promise<never>((_, reject) => {
    let failed = false;
    const fail = (): void => {
      // `end` and then `close` may both arrive: the first one decides.
      if (failed) return;
      failed = true;
      // Clack never reaches its own cleanup, so the cursor it hid would stay hidden in the person's terminal.
      if (output.writable) output.write(SHOW_CURSOR);
      reject(new PromptInputClosedError(message));
    };
    if (input.readableEnded || input.destroyed) {
      fail();
      return;
    }
    input.once("end", fail);
    input.once("close", fail);
    input.once("error", fail);
    stop = () => {
      input.off("end", fail);
      input.off("close", fail);
      input.off("error", fail);
    };
  });
  try {
    return await Promise.race([prompt, closed]);
  } finally {
    stop();
  }
}

/**
 * Asks `request` on `input` and `output` with its Clack prompt; `clackPrompter` races it with the input's end.
 *
 * @param input - the stream the prompt reads.
 * @param output - where the prompt draws.
 * @param request - the question, its kind, default, choices and `validate`.
 * @throws PromptCancelledError when the Operator cancels (Ctrl-C, Escape).
 */
async function askWithClack(
  input: Readable,
  output: Writable,
  request: PromptRequest,
): Promise<PromptAnswer> {
  const streams = { input, output };
  const options = (request.choices ?? []).map((choice) => ({
    value: choice.value,
    label: choice.label ?? choice.value,
    ...(choice.hint === undefined ? {} : { hint: choice.hint }),
  }));
  const validate = (value: string | undefined) => request.validate?.(value ?? "");
  const initial = typeof request.default === "string" ? request.default : undefined;
  switch (request.kind) {
    case "password": {
      return answered(
        request.message,
        await password({ ...streams, message: request.message, validate }),
      );
    }
    case "confirm": {
      const value = await confirm({
        ...streams,
        message: request.message,
        ...(typeof request.default === "boolean" ? { initialValue: request.default } : {}),
      });
      return answered(request.message, value);
    }
    case "select": {
      const value = await select({
        ...streams,
        message: request.message,
        options,
        ...(initial === undefined ? {} : { initialValue: initial }),
      });
      return answered(request.message, value);
    }
    case "multiselect": {
      const value = await multiselect({
        ...streams,
        message: request.message,
        options,
        required: false,
        ...(Array.isArray(request.default) ? { initialValues: [...request.default] } : {}),
      });
      return answered(request.message, value);
    }
    case "search": {
      const value = await autocomplete({
        ...streams,
        message: request.message,
        options,
        ...(initial === undefined ? {} : { initialValue: initial }),
      });
      return answered(request.message, value);
    }
    default: {
      const value = await text({
        ...streams,
        message: request.message,
        // Clack validates what was typed before it falls back to defaultValue: an empty answer takes the default,
        // so the default is what gets checked.
        validate: (typed) => validate(typed === undefined || typed === "" ? initial : typed),
        ...(request.placeholder === undefined ? {} : { placeholder: request.placeholder }),
        ...(initial === undefined
          ? {}
          : { defaultValue: initial, placeholder: request.placeholder ?? initial }),
      });
      return answered(request.message, value);
    }
  }
}

/** A Clack prompter on `input` and `output`. */
export function clackPrompter(input: Readable, output: Writable): Prompter {
  return {
    ask: (request: PromptRequest): Promise<PromptAnswer> =>
      untilInputCloses(input, output, request.message, askWithClack(input, output, request)),
  };
}
