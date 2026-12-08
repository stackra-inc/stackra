/**
 * Stackra file contract:
 * Purpose: unit tests of `SendRequirementRemindersAction`: a system-only job with a per-scope daily cron, no endpoint,
 *          answering the center's counts.
 * Boundary: test only; a stand-in center and a fake action context.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0148; STA-3735.
 */
import { fakeActionContext } from "@stackra/actions/testing";
import { kindOf } from "@stackra/container";
import { ActorKind } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { RequirementStatePermissions } from "#node/access/requirement-state.permissions";
import { SendRequirementRemindersAction } from "#node/actions/send-requirement-reminders.action";
import { SendRequirementRemindersInput } from "#node/schemas/send-requirement-reminders-input.schema";
import type { RequirementCenterService } from "#node/services/requirement-center.service";

describe("SendRequirementRemindersAction", () => {
  it("is a system job on a per-scope daily cron, with no endpoint", () => {
    const options = kindOf(SendRequirementRemindersAction)?.options as Record<string, unknown>;
    expect(options).toMatchObject({
      key: "requirement.remind",
      permission: RequirementStatePermissions.remind,
      actors: [ActorKind.System],
      job: {
        unique: true,
        cron: { schedule: "0 7 * * *", perScope: true, input: { limit: 1000 } },
      },
    });
    expect(options["endpoint"]).toBeUndefined();
  });

  it("answers the center's counts", async () => {
    const remind = vi.fn(async () => ({ reminded: 2, queued: 1 }));
    const action = new SendRequirementRemindersAction({
      remind,
    } as unknown as RequirementCenterService);
    const output = await action.handle(
      SendRequirementRemindersInput.create({ limit: 50 }),
      fakeActionContext(),
    );
    expect({ ...output }).toEqual({ reminded: 2, queued: 1 });
    expect(remind).toHaveBeenCalledWith(50, expect.objectContaining({ at: expect.any(Date) }));
  });
});
