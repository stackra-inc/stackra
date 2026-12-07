/**
 * Stackra file contract:
 * Purpose: unit tests of `MemorySuppressionListDriver` and `suppressionKey`: an added address is found under any case
 *          and surrounding space, with its reason and the clock's time; adding again keeps one entry with the newest
 *          reason; channels are separate; `remove` lifts it once; an entry added by its key (`addKey`) is the same
 *          entry an address adds; a malformed key is refused; and the key is the 64-hex SHA-256 that never holds the
 *          address.
 * Boundary: test only; a fixed `Clock`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0266 (decision 2); ADR 0134; STA-3543; STA-3554 (`addKey`).
 */
import { Clock } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { NotificationChannel } from "#contracts/enums/notification-channel.enum";
import { SuppressionList } from "#contracts/ports/suppression-list.port";
import { MemorySuppressionListDriver } from "#core/drivers/memory-suppression-list.driver";
import { assertSuppressionKey } from "#core/functions/assert-suppression-key.function";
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

describe("MemorySuppressionListDriver.addKey", () => {
  it("suppresses the address whose key a relaying service sent, as add would", async () => {
    const list = new MemorySuppressionListDriver(clockAt("2026-12-07T10:00:00Z"));
    const key = await suppressionKey(NotificationChannel.Mail, "Ada@Example.com");
    await list.addKey(NotificationChannel.Mail, key, "complained");
    await expect(list.find(NotificationChannel.Mail, "ada@example.com")).resolves.toEqual({
      channel: NotificationChannel.Mail,
      reason: "complained",
      at: "2026-12-07T10:00:00.000Z",
      platform: false,
    });
    await list.add(NotificationChannel.Mail, "ada@example.com", "bounced");
    await expect(list.find(NotificationChannel.Mail, "ada@example.com")).resolves.toMatchObject({
      reason: "bounced",
    });
    await expect(list.remove(NotificationChannel.Mail, "ada@example.com")).resolves.toBe(true);
    await expect(list.find(NotificationChannel.Mail, "ada@example.com")).resolves.toBeNull();
  });

  it("refuses a key that is not suppressionKey's form, and stores nothing", async () => {
    const list = new MemorySuppressionListDriver();
    await expect(
      list.addKey(NotificationChannel.Mail, "ada@example.com", "bounced"),
    ).rejects.toThrow(TypeError);
    await expect(list.find(NotificationChannel.Mail, "ada@example.com")).resolves.toBeNull();
  });
});

describe(assertSuppressionKey, () => {
  it("answers a 64-hex lower-case key as it is", async () => {
    const key = await suppressionKey(NotificationChannel.Mail, "ada@example.com");
    expect(assertSuppressionKey(key)).toBe(key);
  });

  it("refuses upper-case hex, a short digest and an address, without repeating the value", () => {
    const upper = "A".repeat(64);
    for (const value of [upper, "ab".repeat(16), "ada@example.com", ""]) {
      expect(() => assertSuppressionKey(value)).toThrow(TypeError);
    }
    expect(() => assertSuppressionKey("ada@example.com")).toThrow(/^(?!.*ada@example\.com)/);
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

  it("matches the shared vector the OS delivery reports pin (mailRecipientKey)", async () => {
    await expect(suppressionKey(NotificationChannel.Mail, "ada@example.com")).resolves.toBe(
      "352395191fa7384ea6977d2806dfab03bb0558031da3bb5486b2184e44cf44e1",
    );
  });

  it("refuses an empty address", async () => {
    await expect(suppressionKey(NotificationChannel.Mail, "  ")).rejects.toThrow(TypeError);
  });
});
