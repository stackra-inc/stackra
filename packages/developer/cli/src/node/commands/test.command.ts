/**
 * Stackra file contract:
 * Purpose: `TestCommand`, `stackra test`: run the member's tests of one tier (in a workspace: every member through turbo,
 *          every tier), gen first when the member is configured; the exit code is the
 *          tool's. `--json`: the exit code and the tool's output as lines (the tool never takes the terminal then).
 *          At the workspace root the words after `--` go to the task's tool (A45).
 * Boundary: the body is `toolCommand("test")`, unchanged: it resolves the member's tool and starts it without a shell.
 * Runtime: node
 * Governing contract: ADR 0295 (decision 5); ADR 0282 (decision 3); ADR 0182 (decision 1: the contract and load
 *                     tiers); STA-317; ADR 0506; ADR 0500 (decision 7); STA-2883; STA-2837; STA-2838;
 *                     amendment 2026-12-04 item A45; STA-3462 (F-04: `--tier int` at the root).
 */
import { Argument, Command, Option, type CommandIo } from "@stackra/console";
import { List, Str } from "@stackra/validation";

import { runBody } from "#node/functions/run-body.function";
import { toolCommand } from "#node/functions/tool-command.function";
import type { CliCommand } from "#node/types/cli-command.type";

/** The body: gen, then the member's tool. */
const TEST_BODY = toolCommand(
  "test",
  "Generate, then run the member's tests (--tier unit, int, contract, load, e2e or wiring)",
);

/** Runs the member's tests. */
export class TestCommand extends Command({
  name: "test",
  description: TEST_BODY.summary,
  bin: true,
  examples: [
    "stackra test",
    "stackra test --tier int",
    "stackra test --tier load",
    "stackra test --coverage",
    "stackra test --json",
  ],
}) {
  /** The body it runs, unchanged; every option the body reads is a field here. */
  static readonly body: CliCommand = TEST_BODY;

  /** The test tier. */
  @Option({
    description:
      "unit (default), int (with its services), contract, load (k6, STA-317), e2e or wiring; at a workspace root each runs in every member",
    // The tiers the body accepts (resolveTool for a member, toolCommand at the workspace root, ADR 0182 decision 1;
    // load, the k6 soaks of STA-317; wiring, the generated wiring suite in the engine's test run, STA-2838). At the
    // root a tier is the turbo task `test:<tier>` (unit: `test`), int included (F-04 of the 0.34.0 test matrix).
    choices: ["unit", "int", "contract", "load", "e2e", "wiring"],
  })
  @Str
  tier?: string;

  /** One of an app's targets. */
  @Option({ description: "The app target to test (an app with several)" })
  @Str
  target?: string;

  /**
   * Measure coverage: the unit tier runs `test:coverage` instead of `test`, with the ADR 0182 floors. The body
   * (`toolCommand`) reads it and refuses it with another tier, so it must be declared here or the line never reaches it.
   */
  @Option({
    description: "Measure coverage of the unit tier (runs test:coverage, with its floors)",
  })
  coverage = false;

  /** The words after `--`, handed to the tool after its default arguments at the workspace root (A45). */
  @Argument({ description: "Arguments for the tool at the workspace root, written after --" })
  @List
  args: string[] = [];

  /** Runs the tool; the exit code is its own. */
  handle(io: CommandIo): Promise<number> {
    return runBody(io, TEST_BODY, {
      values: { tier: this.tier, target: this.target, coverage: this.coverage },
      rest: this.args,
    });
  }
}
