"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
const STAGES = ["new","researched","qualified","draft_generated","approved","contacted","responded","meeting_scheduled","proposal_sent","negotiation","won","lost"];
type Data = { counts: Record<string, number>; total: number; pending: number; approved: number;
  due: { id: string; due_date: string; leads: { business_name: string } }[];
  logs: { id: string; workflow: string; status: string; created_at: string }[] };
export default function Dashboard() {
  const router = useRouter();
  const [data, setData] = useState<Data>(); const [error, setError] = useState(""); const [days, setDays] = useState(0);
  useEffect(() => { let live = true; (async () => {
    setData(undefined); setError("");
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return router.replace("/login");
    const me = await supabase.from("profiles").select("is_admin").eq("id", session.user.id).maybeSingle();
    if (!me.data?.is_admin) { if (live) setError(me.error?.message ?? "This account is not an administrator."); return; }
    const since = new Date(days ? Date.now() - days * 864e5 : 0).toISOString();
    const head = { count: "exact" as const, head: true };
    const stage = await Promise.all(STAGES.map(s => supabase.from("leads").select("*", head).eq("status", s).gte("created_at", since)));
    const [p, a, due, logs] = await Promise.all([
      supabase.from("outreach_drafts").select("*", head).eq("status", "pending"),
      supabase.from("outreach_drafts").select("*", head).eq("status", "approved"),
      supabase.from("follow_ups").select("id,due_date,leads(business_name)").eq("done", false).order("due_date").limit(10),
      supabase.from("automation_logs").select("id,workflow,status,created_at").order("created_at", { ascending: false }).limit(10)]);
    const failed = [...stage, p, a, due, logs].find(r => r.error);
    if (!live) return;
    if (failed) return setError(failed.error!.message);
    const counts = Object.fromEntries(STAGES.map((s, i) => [s, stage[i].count ?? 0]));
    setData({ counts, total: Object.values(counts).reduce((x, y) => x + y, 0), pending: p.count ?? 0, approved: a.count ?? 0,
      due: due.data as unknown as Data["due"], logs: logs.data ?? [] });
  })(); return () => { live = false; }; }, [days, router]);
  const stat = (label: string, n: number) => <div key={label} className="border-l-4 border-[#e8a317] bg-white p-3">
    <div className="text-2xl font-semibold">{n}</div><div className="text-sm capitalize">{label.replaceAll("_", " ")}</div></div>;
  return <main className="mx-auto max-w-5xl p-6">
    <header className="mb-6 flex flex-wrap items-center gap-3"><h1 className="mr-auto text-2xl font-semibold">Dashboard</h1>
      <select aria-label="Lead date range" value={days} onChange={e => setDays(+e.target.value)} className="rounded border bg-white p-2">
        <option value={0}>All time</option><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option></select>
      <button onClick={async () => { await supabase.auth.signOut(); router.replace("/login"); }} className="underline">Sign out</button></header>
    {error ? <p role="alert" className="text-red-700">{error}</p> : !data ? <p>Loading…</p> : <>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stat("total leads", data.total)}{stat("pending approvals", data.pending)}{stat("approved drafts", data.approved)}
        {STAGES.map(s => stat(s, data.counts[s]))}</section>
      <h2 className="mt-8 mb-2 font-semibold">Follow-ups due</h2>
      {data.due.length ? data.due.map(f => <p key={f.id}>{f.due_date}: {f.leads.business_name}</p>) : <p>No follow-ups scheduled.</p>}
      <h2 className="mt-8 mb-2 font-semibold">Recent automation</h2>
      {data.logs.length ? data.logs.map(l => <p key={l.id}>{new Date(l.created_at).toLocaleString()}: {l.workflow}, {l.status}</p>) : <p>No automation has run yet.</p>}
    </>}
  </main>;
}
