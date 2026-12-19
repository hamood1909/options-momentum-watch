import { describe, expect, it } from "vitest";

import { sessionClock } from "@/lib/momentum";

describe("US trading session clock", () => {
  it("reports no finished hour before 10:30 New York time", () => {
    // 10:00 in New York (EST = UTC-5)
    const c = sessionClock(new Date("2026-12-18T15:00:00Z"));
    expect(c.sessionDate).toBe("2026-12-18");
    expect(c.completedSlot).toBeNull();
    expect(c.sessionClosed).toBe(false);
  });

  it("marks one hour finished each hour during the session", () => {
    expect(sessionClock(new Date("2026-12-18T15:31:00Z")).completedSlot).toBe(1);
    expect(sessionClock(new Date("2026-12-18T18:45:00Z")).completedSlot).toBe(4);
  });

  it("closes the session at 16:00 New York time", () => {
    expect(sessionClock(new Date("2026-12-18T20:59:00Z")).sessionClosed).toBe(false);
    const c = sessionClock(new Date("2026-12-18T21:00:00Z"));
    expect(c.completedSlot).toBe(7);
    expect(c.sessionClosed).toBe(true);
  });

  it("treats weekends as non-trading days", () => {
    const c = sessionClock(new Date("2026-12-19T18:00:00Z"));
    expect(c.isTradingDay).toBe(false);
    expect(c.completedSlot).toBeNull();
  });
});
