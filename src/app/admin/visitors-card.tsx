"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { InsightsPeriod } from "@/lib/sales-insights";
import type { VisitorProblem, VisitorReport } from "@/lib/visitors";
import styles from "./studio.module.css";

type AdminFetch = (path: string, init?: RequestInit) => Promise<unknown>;
type Answer = { readerEmail: string; propertyId: string | null } & (
  | { connected: true; report: VisitorReport }
  | { connected: false; problem: VisitorProblem }
);

const problemText: Record<VisitorProblem, string> = {
  not_connected: "Connect Google Analytics once, and visitor numbers appear here.",
  no_access: "Google will not share the numbers yet. Check the Property ID, and that the address below was added as a Viewer.",
  api_off: "Visitor reading is not switched on in Google Cloud yet. Ask your developer to switch on the Google Analytics Data API.",
  unavailable: "Google did not answer. Try again in a few minutes.",
};

/** How many people visited, from the shop's own Google Analytics. */
export function VisitorsCard({ adminFetch, period }: { adminFetch: AdminFetch; period: InsightsPeriod }) {
  const [loaded, setLoaded] = useState<{ period: InsightsPeriod; answer: Answer } | null>(null);
  const [error, setError] = useState("");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const answer = await adminFetch(`/api/admin/visitors?period=${period}`) as Answer;
      setLoaded({ period, answer }); setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load visitor numbers");
    }
  }, [adminFetch, period]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function connect(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      await adminFetch("/api/admin/visitors", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ propertyId: typed }) });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That did not save");
    } finally { setBusy(false); }
  }

  const answer = loaded?.answer ?? null;
  const current = loaded?.period === period;
  const top = answer?.connected ? Math.max(1, ...answer.report.sources.map((row) => row.visits)) : 1;

  return <div className={styles.card}>
    <h2>Visitors</h2>
    {error && <p className={styles.warn} role="alert">{error}</p>}
    {!answer ? !error && <p role="status">Loading visitor numbers…</p>
      : answer.connected ? <div aria-busy={!current}>
        <dl className={styles.visitorStats}>
          <div><dt>People</dt><dd>{current ? answer.report.visitors.toLocaleString("en-GH") : "…"}</dd></div>
          <div><dt>Visits</dt><dd>{current ? answer.report.visits.toLocaleString("en-GH") : "…"}</dd></div>
          <div><dt>Pages seen</dt><dd>{current ? answer.report.pageViews.toLocaleString("en-GH") : "…"}</dd></div>
        </dl>
        {current && (answer.report.sources.length > 0 ? <>
          <h3 className={styles.visitorHeading}>Where visits came from</h3>
          <ol className={styles.rankList}>{answer.report.sources.map((row) => <li key={row.label}>
            <div><strong>{row.label}</strong><span>{row.visits.toLocaleString("en-GH")} {row.visits === 1 ? "visit" : "visits"}</span></div>
            <i style={{ width: `${Math.max(6, Math.round((row.visits / top) * 100))}%` }} aria-hidden="true" />
          </li>)}</ol>
        </> : <p>No visits counted in this period yet.</p>)}
        <small className={styles.fieldNote}>Counted by your Google Analytics. Today&apos;s numbers can be a few hours behind. Some phones and ad blockers are not counted.</small>
      </div>
      : <div>
        <p>{problemText[answer.problem]}</p>
        {answer.problem !== "unavailable" && answer.problem !== "api_off" && <>
          <ol className={styles.codSteps}>
            <li>Open <a href="https://analytics.google.com/analytics/web/" target="_blank" rel="noreferrer">Google Analytics</a>, then <strong>Admin</strong> (the cog).</li>
            <li>Open <strong>Property access management</strong>, press <strong>+</strong>, add this address and choose <strong>Viewer</strong>:<br /><code className={styles.readerEmail}>{answer.readerEmail}</code></li>
            <li>Open <strong>Property settings</strong> and copy the <strong>Property ID</strong> (a number).</li>
            <li>Paste it here and press <strong>Connect</strong>.</li>
          </ol>
          <form className={styles.visitorForm} onSubmit={connect}>
            <input inputMode="numeric" value={typed} onChange={(event) => setTyped(event.target.value)} placeholder={answer.propertyId ?? "Property ID, for example 123456789"} aria-label="Google Analytics Property ID" maxLength={30} required />
            <button type="submit" className={styles.primary} disabled={busy}>{busy ? "Checking…" : "Connect"}</button>
          </form>
        </>}
        <button type="button" className={styles.secondary} onClick={() => void load()}>Try again</button>
      </div>}
  </div>;
}
