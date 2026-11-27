// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { buildAskDataSummary } from "@/lib/askDataSummary";
import { isExcludedTopLocation } from "@/lib/locations";
import type { FilterState, NormalizedIncident } from "@/types/incident";
import askData, { questionSchema } from "../../server/ask-data.mjs";

const filters: FilterState = { dateRange: "custom", customStartDate: "2026-11-01", customEndDate: "2026-11-06", district: [], beat: [], priority: "", callType: "" };
const now = new Date(2026, 10, 10, 12);
function row(day: number, district = "3D", address = "100 PUBLIC RD"): NormalizedIncident {
  return { id: `${day}`, startTime: new Date(2026, 10, day, 12), district, address, callType: "Theft", crNumber: "do-not-send", raw: { confidential: "do-not-send" } };
}
function summary() { return buildAskDataSummary([row(1), row(4), row(5), row(6, "4D")], filters, now, now); }
const env = { OPENAI_API_KEY: "test-key" };
async function request(body = { question: "Are 3D calls increasing?", summary: summary() }, options: Record<string, unknown> = {}, upstream?: { ok: boolean; status: number; json?: () => Promise<unknown> }, settings = env) {
  let status = 0;
  let response;
  const fetcher = vi.fn().mockResolvedValue(upstream || { ok: true, json: async () => ({ status: "completed", model: "test", output: [{ type: "message", content: [{ type: "output_text", text: "3D calls increased [District 3D]." }] }], usage: { input_tokens: 500, output_tokens: 50 } }) });
  const res = { writeHead: (code) => { status = code; }, end: (value) => { response = JSON.parse(value); } };
  await askData({ method: "POST", headers: {}, body, ...options }, res, { env: settings, fetch: fetcher });
  return { status, response, fetcher };
}

describe("Ask Data aggregates", () => {
  it("excludes the Rockville reporting station from rankings without removing CFS totals", () => {
    const rows = [{ ...row(1, "3D", "1 BLK W MONTGOMERY AVE"), city: "ROCKVILLE" }, row(2),
      { ...row(3, "3D", "200 OTHER RD"), callType: "Station Response" }];
    const data = buildAskDataSummary(rows, filters, now, now);
    expect(data.totalCalls).toBe(3);
    expect(data.scopes[0].topLocations).toEqual([{ label: "100 PUBLIC RD", calls: 1 }]);
    expect(data.scopes.find((scope) => scope.district === "3D").topLocations).toEqual(data.scopes[0].topLocations);
    expect(data.scopes[0].topCallTypes).toContainEqual({ label: "THEFT", calls: 2 });
  });
  it("matches station address variants without excluding nearby blocks or other towns", () => {
    for (const address of ["1 BLK W MONTGOMERY AVE", " 1  blk w. montgomery ave. ", "1 BLOCK OF WEST MONTGOMERY AVENUE"]) {
      expect(isExcludedTopLocation({ address, city: "Rockville" })).toBe(true);
    }
    expect(isExcludedTopLocation({ address: "1 BLK W MONTGOMERY AVE" })).toBe(true);
    expect(isExcludedTopLocation({ address: "100 BLK W MONTGOMERY AVE", city: "ROCKVILLE" })).toBe(false);
    expect(isExcludedTopLocation({ address: "1 BLK MONTGOMERY VILLAGE AVE", city: "GAITHERSBURG" })).toBe(false);
    expect(isExcludedTopLocation({ address: "1 BLK W MONTGOMERY AVE", city: "OTHER CITY" })).toBe(false);
  });
  it("compares equal windows and isolates district counts", () => {
    const data = summary();
    expect(questionSchema.safeParse({ question: "What changed?", summary: data }).success).toBe(true);
    expect(data.comparisonDays).toBe(3);
    expect(data.scopes.find((scope) => scope.district === "3D")).toMatchObject({ earlierCalls: 1, laterCalls: 2, changePercent: 100 });
    expect(data.scopes.find((scope) => scope.district === "4D")).toMatchObject({ earlierCalls: 0, laterCalls: 1, changePercent: null });
    expect(JSON.stringify(data)).not.toContain("do-not-send");
  });
  it("omits the middle day in odd windows and excludes today", () => {
    const data = buildAskDataSummary([row(1), row(3), row(5), row(6)], { ...filters, customEndDate: "2026-11-20" }, now, new Date(2026, 10, 6));
    expect(data.totalCalls).toBe(3);
    expect(data.comparisonDays).toBe(2);
    expect(data.scopes[0]).toMatchObject({ earlierCalls: 1, laterCalls: 1, changePercent: 0 });
  });
  it("normalizes location spacing and case before ranking", () => {
    const data = buildAskDataSummary([row(1), row(2, "3D", " 100   public rd ")], filters, now, now);
    expect(data.scopes[0].topLocations).toEqual([{ label: "100 PUBLIC RD", calls: 2 }]);
  });
});

describe("Ask Data endpoint", () => {
  it("stays disabled without configured server credentials", async () => {
    const result = await request(undefined, {}, undefined, { ...env, OPENAI_API_KEY: "" });
    expect(result.status).toBe(503);
    expect(result.fetcher).not.toHaveBeenCalled();
  });
  it("rejects unsupported methods and oversized bodies", async () => {
    expect((await request(undefined, { method: "GET" })).status).toBe(405);
    const result = await request(undefined, { body: "x".repeat(80001) });
    expect(result.status).toBe(400);
    expect(result.fetcher).not.toHaveBeenCalled();
  });
  it("accepts public questions without an access code", async () => {
    const result = await request();
    expect(result.status).toBe(200);
    expect(result.fetcher).toHaveBeenCalledOnce();
  });
  it("rejects raw records or unknown fields", async () => {
    const result = await request({ question: "What changed?", summary: { ...summary(), rows: [{ cr_number: "private" }] } });
    expect(result.status).toBe(400);
    expect(result.fetcher).not.toHaveBeenCalled();
  });
  it("rejects empty scopes", async () => {
    const result = await request({ question: "What changed?", summary: { ...summary(), totalCalls: 0 } });
    expect(result.status).toBe(400);
    expect(result.fetcher).not.toHaveBeenCalled();
  });
  it("calls Responses server-side with bounded output and no response storage", async () => {
    const result = await request();
    expect(result.status).toBe(200);
    const [url, options] = result.fetcher.mock.calls[0];
    expect(url).toBe("https://api.openai.com/v1/responses");
    expect(JSON.parse(options.body)).toMatchObject({ model: "gpt-4.1-mini", store: false, max_output_tokens: 900 });
    expect(result.response.answer).toContain("[District 3D]");
    expect(JSON.stringify(result.response)).not.toContain("test-key");
  });
  it("shows quota errors without leaking upstream error bodies", async () => {
    const result = await request(undefined, {}, { ok: false, status: 429 });
    expect(result.status).toBe(502);
    expect(result.response.error).toContain("quota");
  });
  it("does not display a truncated response as a complete answer", async () => {
    const result = await request(undefined, {}, { ok: true, status: 200, json: async () => ({ status: "incomplete", output: [] }) });
    expect(result.status).toBe(502);
    expect(result.response.error).toContain("incomplete");
  });
  it("retains the instance request limit for public questions", async () => {
    for (let attempt = 0; attempt < 21; attempt++) {
      const result = await request();
      if (result.status === 429) {
        expect(result.fetcher).not.toHaveBeenCalled();
        return;
      }
    }
    throw new Error("Expected the public request limit to reject further paid calls");
  });
});
