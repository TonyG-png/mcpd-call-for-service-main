import { describe, expect, it } from "vitest";
import { isFreshCoverage, type CachedCfs } from "@/services/cfsCache";

const now = new Date(2026, 10, 27, 12);
const entry: CachedCfs = {
  id: "test", dataset: "cfs", start: new Date(2026, 0, 1).getTime(),
  end: new Date(2026, 10, 27).getTime(), updatedAt: new Date(2026, 10, 27, 8).getTime(),
  columns: [], mapping: {}, rows: [],
};

describe("daily CFS cache coverage", () => {
  it("reuses YTD for shorter complete-day ranges, including empty results", () => {
    expect(isFreshCoverage(entry, "cfs", new Date(2026, 10, 20).getTime(), entry.end, now)).toBe(true);
  });
  it("expires at the next calendar day rather than after 24 hours", () => {
    expect(isFreshCoverage(entry, "cfs", entry.start, entry.end, new Date(2026, 10, 28, 0, 1))).toBe(false);
  });
  it("rejects missing coverage and a changed source configuration", () => {
    expect(isFreshCoverage(entry, "other", entry.start, entry.end, now)).toBe(false);
    expect(isFreshCoverage(entry, "cfs", entry.start - 1, entry.end, now)).toBe(false);
    expect(isFreshCoverage(entry, "cfs", entry.start, entry.end + 1, now)).toBe(false);
  });
  it("expires over year boundaries and rejects future timestamps", () => {
    expect(isFreshCoverage(entry, "cfs", entry.start, entry.end, new Date(2027, 0, 1))).toBe(false);
    expect(isFreshCoverage({ ...entry, updatedAt: now.getTime() + 1000 }, "cfs", entry.start, entry.end, now)).toBe(false);
  });
});
