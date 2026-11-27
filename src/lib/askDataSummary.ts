import { getDateRangeBounds } from "@/lib/dateRanges";
import { isExcludedTopLocation } from "@/lib/locations";
import type { FilterState, NormalizedIncident } from "@/types/incident";

export function dayLabel(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function topCounts(rows: NormalizedIncident[], field: "address" | "callType") {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (field === "address" && isExcludedTopLocation(row)) continue;
    const value = row[field]?.trim().replace(/\s+/g, " ").toUpperCase().slice(0, 160);
    if (value) counts.set(value, (counts.get(value) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10).map(([label, calls]) => ({ label, calls }));
}

export function buildAskDataSummary(rows: NormalizedIncident[], filters: FilterState, updatedAt: Date, now = new Date()) {
  const bounds = getDateRangeBounds(filters.dateRange, now, filters.customStartDate, filters.customEndDate);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = bounds.end && bounds.end < today ? bounds.end : today;
  const start = bounds.start;
  const calendarDay = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  const days = calendarDay(end) - calendarDay(start);
  if (days < 2 || days > 4000) throw new Error("Choose a date range with at least two complete days and no more than ten years.");
  const comparisonDays = Math.floor(days / 2);
  const middle = addDays(start, comparisonDays);
  const laterStart = addDays(end, -comparisonDays);
  const included = rows.filter((row) => row.startTime && row.startTime >= start && row.startTime < end);
  const summarize = (district: string, group: NormalizedIncident[]) => {
    const earlierCalls = group.filter((row) => row.startTime < middle).length;
    const laterCalls = group.filter((row) => row.startTime >= laterStart).length;
    return {
      district, calls: group.length, earlierCalls, laterCalls,
      changePercent: earlierCalls ? Math.round((laterCalls - earlierCalls) / earlierCalls * 1000) / 10 : null,
      topLocations: topCounts(group, "address"), topCallTypes: topCounts(group, "callType"),
    };
  };
  const districts = [...new Set(included.map((row) => row.district || "Unknown"))].sort();
  const monthCounts = new Map<string, number>();
  const hours = Array.from({ length: 24 }, (_, hour) => ({ label: `${String(hour).padStart(2, "0")}:00`, calls: 0 }));
  for (const row of included) {
    const month = dayLabel(row.startTime).slice(0, 7);
    monthCounts.set(month, (monthCounts.get(month) || 0) + 1);
    hours[row.startTime.getHours()].calls++;
  }
  return {
    source: "Montgomery County public CFS dashboard" as const,
    start: dayLabel(start), endExclusive: dayLabel(end), updatedAt: updatedAt.toISOString(),
    filters: { districts: filters.district, beats: filters.beat, priority: filters.priority, callType: filters.callType },
    totalCalls: included.length, comparisonDays,
    earlierStart: dayLabel(start), earlierEndExclusive: dayLabel(middle),
    laterStart: dayLabel(laterStart), laterEndExclusive: dayLabel(end),
    scopes: [summarize("All selected calls", included), ...districts.map((district) =>
      summarize(district, included.filter((row) => (row.district || "Unknown") === district)))],
    byMonth: [...monthCounts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([label, calls]) => ({ label, calls })),
    byHour: hours,
  };
}
