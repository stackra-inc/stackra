/**
 * Stackra file contract:
 * Purpose: unit tests of `MemorySuppressionListDriver` and `suppressionKey`: an added address is found under any case
 *          and surrounding space, with its reason and the clock's time; adding again keeps one entry with the newest
 *          reason; channels are separate; `remove` lifts it once; and the key is the 64-hex SHA-256 that never holds
 *          the address.
 * Boundary: test only; a fixed `Clock`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0266 (decision 2); ADR 0134; STA-3543.
 */
import { Clock } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { NotificationChannel } from "#contracts/enums/notification-channel.enum";
import { SuppressionList } from "#contracts/ports/suppression-list.port";
import { MemorySuppressionListDriver } from "#core/drivers/memory-suppression-list.driver";
import { suppressionKey } from "#core/functions/suppression-key.function";

/** A clock that answers `at`. */
const clockAt = (at: string) =>
  new (class extends Clock {
    now(): Date {
      return new Date(at);
    }
  })();

describe(MemorySuppressionListDriver, () => {
  it("is the SuppressionList port", () => {
    expect(new MemorySuppressionListDriver()).toBeInstanceOf(SuppressionList);
  });

  it("finds an added address under any case and spacing, with its reason and time", async () => {
    const list = new MemorySuppressionListDriver(clockAt("2026-12-07T09:00:00Z"));
    await list.add(NotificationChannel.Mail, "Ada@Example.com", "bounced");
    await expect(list.find(NotificationChannel.Mail, " ada@example.COM ")).resolves.toEqual({
      channel: NotificationChannel.Mail,
      reason: "bounced",
      at: "2026-12-07T09:00:00.000Z",
      platform: false,
    });
    await expect(list.find(NotificationChannel.Sms, "ada@example.com")).resolves.toBeNull();
  });

  it("keeps one entry with the newest reason, and lifts it once", async () => {
    const list = new MemorySuppressionListDriver();
    await list.add(NotificationChannel.Mail, "ada@example.com", "bounced");
    await list.add(NotificationChannel.Mail, "ada@example.com", "complained");
    await expect(list.find(NotificationChannel.Mail, "ada@example.com")).resolves.toMatchObject({
      reason: "complained",
    });
    await expect(list.remove(NotificationChannel.Mail, "ada@example.com")).resolves.toBe(true);
    await expect(list.remove(NotificationChannel.Mail, "ada@example.com")).resolves.toBe(false);
    await expect(list.find(NotificationChannel.Mail, "ada@example.com")).resolves.toBeNull();
  });
});

describe(suppressionKey, () => {
  it("is the 64-hex SHA-256 of the channel and the normalised address, never the address", async () => {
    const key = await suppressionKey(NotificationChannel.Mail, " Ada@Example.com");
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).toBe(await suppressionKey(NotificationChannel.Mail, "ada@example.com"));
    expect(key).not.toBe(await suppressionKey(NotificationChannel.Sms, "ada@example.com"));
    expect(key).not.toContain("ada");
  });

  it("refuses an empty address", async () => {
    await expect(suppressionKey(NotificationChannel.Mail, "  ")).rejects.toThrow(TypeError);
  });
});
