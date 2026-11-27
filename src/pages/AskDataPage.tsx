import { useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, Loader2, Send, MessageSquareText } from "lucide-react";
import { useData } from "@/context/DataContext";
import { buildAskDataSummary } from "@/lib/askDataSummary";

export default function AskDataPage() {
  const { filteredIncidents, filters, lastRefreshed, isLoading, error: dataError } = useData();
  const [question, setQuestion] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ answer: string; question: string; summary: ReturnType<typeof buildAskDataSummary>; usage?: { inputTokens: number; outputTokens: number } } | null>(null);
  const summary = useMemo(() => {
    if (!lastRefreshed) return null;
    try { return buildAskDataSummary(filteredIncidents, filters, lastRefreshed); }
    catch { return null; }
  }, [filteredIncidents, filters, lastRefreshed]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!summary || busy) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/ask-data", {
        method: "POST", headers: { "Content-Type": "application/json", "X-Ask-Data-Code": accessCode },
        body: JSON.stringify({ question, summary }), signal: AbortSignal.timeout(60000),
      });
      if (!response.headers.get("content-type")?.includes("application/json")) throw new Error("Ask Data API is unavailable. Start the API server locally or deploy the API function.");
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not answer the question.");
      setResult({ answer: body.answer, question, summary, usage: body.usage });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not reach Ask Data.");
    } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h2 className="text-xl font-display font-bold">Ask About the Data</h2>
        <p className="mt-1 text-sm text-muted-foreground">Answers based on the selected public calls-for-service data.</p>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 border-y border-border py-3 text-sm">
        <span><strong>{summary?.totalCalls.toLocaleString() ?? "—"}</strong> calls selected</span>
        {summary && <span>{summary.start} through the day before {summary.endExclusive}</span>}
      </div>
      <form onSubmit={submit} className="space-y-3">
        <label className="block text-sm font-medium" htmlFor="data-question">Your question</label>
        <textarea id="data-question" value={question} onChange={(event) => setQuestion(event.target.value)}
          minLength={3} maxLength={1000} required rows={4} disabled={busy}
          placeholder="Are calls going up or down in the 3rd district? Where are the highest-call locations?"
          className="w-full rounded-md border border-input bg-background p-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex-1 text-xs font-medium" htmlFor="ask-access-code">Access code
            <input id="ask-access-code" type="password" autoComplete="off" required maxLength={200}
              value={accessCode} onChange={(event) => setAccessCode(event.target.value)}
              className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </label>
          <button type="submit" disabled={busy || isLoading || !!dataError || !summary?.totalCalls}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{busy ? "Analyzing…" : "Ask"}
          </button>
        </div>
        <p className="text-xs text-muted-foreground">Uses the filters above. Trend comparisons use two equal-length windows within the selected period. Public aggregate summaries are sent to OpenAI; individual call records and CR numbers are excluded. Do not enter sensitive information.</p>
      </form>
      {(isLoading || dataError || !summary) && <p className="text-sm text-muted-foreground">{isLoading ? "Loading calls for the selected period…" : dataError || "Choose at least two complete days to ask a question."}</p>}
      {error && <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive p-3 text-sm text-destructive"><AlertTriangle className="h-4 w-4 shrink-0" />{error}</div>}
      {result && <section className="space-y-4 border-t border-border pt-5" aria-live="polite">
        <h3 className="flex items-center gap-2 font-semibold"><MessageSquareText className="h-4 w-4" />{result.question}</h3>
        <p className="whitespace-pre-wrap break-words text-sm leading-7">{result.answer}</p>
        <details className="rounded-md border border-border p-3 text-xs">
          <summary className="cursor-pointer font-medium">Supporting data snapshot · {result.summary.totalCalls.toLocaleString()} calls</summary>
          <p className="mt-3 text-muted-foreground">{result.summary.start} through the day before {result.summary.endExclusive}. Data updated {new Date(result.summary.updatedAt).toLocaleString()}. This snapshot retains the filters used when asking.</p>
          <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-words">{JSON.stringify(result.summary, null, 2)}</pre>
        </details>
        {result.usage && <p className="text-[11px] text-muted-foreground">API usage: {result.usage.inputTokens.toLocaleString()} input tokens · {result.usage.outputTokens.toLocaleString()} output tokens</p>}
      </section>}
    </div>
  );
}
