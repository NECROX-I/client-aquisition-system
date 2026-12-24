"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
const TABLES = ["leads","lead_research","lead_scores","outreach_drafts","follow_ups","activities","automation_logs","profiles"];
const REPLIED = ["responded","meeting_scheduled","proposal_sent","negotiation","won"];
type Lead = { industry: string | null; status: string; deal_value: number | null };

async function all(table: string) {
  const rows: Record<string, unknown>[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await supabase.from(table).select("*").order("id").range(i, i + 999);
    if (error) throw new Error(error.message);
    rows.push(...data); if (data.length < 1000) return rows;
  }
}
export default function Summary() {
  const router = useRouter(); const [leads, setLeads] = useState<Lead[]>(); const [msg, setMsg] = useState("");
  useEffect(() => { supabase.auth.getSession().then(({ data }) => data.session
    ? all("leads").then(r => setLeads(r as unknown as Lead[]), e => setMsg(e.message)) : router.replace("/login")); }, [router]);
  async function backup() {
    try {
      const data = Object.fromEntries(await Promise.all(TABLES.map(async t => [t, await all(t)])));
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
      a.download = `elora-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(a.href);
      setMsg("Backup downloaded. Keep it private.");
    } catch (e) { setMsg((e as Error).message); }
  }
  const byIndustry: Record<string, Lead[]> = {};
  for (const l of leads ?? []) (byIndustry[l.industry || "Unknown"] ??= []).push(l);
  const groups = Object.entries(byIndustry);
  const sum = (ls: Lead[], keep: (s: string) => boolean) => ls.filter(l => keep(l.status)).reduce((n, l) => n + Number(l.deal_value ?? 0), 0).toLocaleString("en-IN");
  return <main className="mx-auto max-w-4xl p-6">
    <h1 className="mb-4 text-2xl font-semibold">Summary</h1>
    <button onClick={backup} className="mb-4 rounded border bg-white px-3 py-2">Download backup</button>
    {msg && <p role="status">{msg}</p>}
    {!leads ? <p>Loading…</p> : <div className="overflow-x-auto"><table className="w-full bg-white text-left text-sm">
      <thead><tr>{["Industry","Leads","Awaiting reply","Replied","Won","Lost","Open value (₹)","Won value (₹)"].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead>
      <tbody>{groups.map(([name, ls]) => <tr key={name} className="border-t">{[name, ls.length,
        ls.filter(l => l.status === "contacted").length, ls.filter(l => REPLIED.includes(l.status)).length,
        ls.filter(l => l.status === "won").length, ls.filter(l => l.status === "lost").length,
        sum(ls, s => s !== "won" && s !== "lost"), sum(ls, s => s === "won")].map((v, i) => <td key={i} className="p-2">{v}</td>)}</tr>)}</tbody></table></div>}
  </main>;
}
