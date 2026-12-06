/**
 * Stackra file contract:
 * Purpose: unit tests of `cronTriggerPlanOf`: `tick` ticks with the cron actions, `schedules` ticks without them
 *          (`crons: false`), `fire:<key>` tokens become the keys in order, task names the tasks in order, and an
 *          unknown token, an empty fire key or an expression listed twice throws; the plan is plain JSON data.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 4).
 */
import { describe, expect, it } from "@stackra/testing";

import { cronTriggerPlanOf } from "#core/functions/cron-trigger-plan-of.function";

describe("cronTriggerPlanOf", () => {
  it("turns each row's tokens into what its expression runs", () => {
    expect(
      cronTriggerPlanOf([
        { cron: "* * * * *", runs: "tick relay workflows" },
        { cron: "*/5 * * * *", runs: "schedules fire:a.b.c@1" },
        { cron: "0 9 * * *", runs: "fire:x.y.z@1 fire:a.b.c@2" },
      ]),
    ).toEqual({
      "* * * * *": { tick: true, fire: [], tasks: ["relay", "workflows"] },
      "*/5 * * * *": { tick: true, crons: false, fire: ["a.b.c@1"] },
      "0 9 * * *": { tick: false, fire: ["x.y.z@1", "a.b.c@2"] },
    });
  });

  it("ticks with the crons when a row says both tick and schedules", () => {
    expect(cronTriggerPlanOf([{ cron: "* * * * *", runs: "schedules tick" }])).toEqual({
      "* * * * *": { tick: true, fire: [] },
    });
  });

  it("answers an empty plan for no rows, as plain JSON data", () => {
    expect(cronTriggerPlanOf([])).toEqual({});
    const plan = cronTriggerPlanOf([{ cron: "* * * * *", runs: "relay" }]);
    // oxlint-disable-next-line unicorn/prefer-structured-clone -- a JSON round trip on purpose: the entry writes the plan as a JSON literal
    expect(JSON.parse(JSON.stringify(plan))).toEqual(plan);
    expect(plan).toEqual({ "* * * * *": { tick: false, fire: [], tasks: ["relay"] } });
  });

  it("throws for an unknown token, an empty fire key or an expression listed twice", () => {
    expect(() => cronTriggerPlanOf([{ cron: "* * * * *", runs: "tick backup" }])).toThrow(
      "runs an unknown step: backup",
    );
    expect(() => cronTriggerPlanOf([{ cron: "* * * * *", runs: "fire:" }])).toThrow(TypeError);
    expect(() =>
      cronTriggerPlanOf([
        { cron: "* * * * *", runs: "tick" },
        { cron: "* * * * *", runs: "relay" },
      ]),
    ).toThrow("listed twice");
  });
});
