"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { box, useRows, withdraw, nice } from "@/lib/crm";
type Lead = { id: string; business_name: string; status: string; next_follow_up: string | null };
type Log = { id: string; workflow: string; status: string; message: string; created_at: string };

export default function Home() {
  const router = useRouter(); const [busy, setBusy] = useState(false);
  const { rows, msg, setMsg, load } = useRows<Lead>(() => supabase.from("leads").select("id,business_name,status,next_follow_up").order("next_follow_up").limit(1000));
  const drafts = useRows<{ id: string }>(() => supabase.from("outreach_drafts").select("id").eq("status", "pending"));
  const logs = useRows<Log>(() => supabase.from("automation_logs").select("*").order("created_at", { ascending: false }).limit(5));
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const due = (rows ?? []).filter(l => l.next_follow_up && l.next_follow_up <= today);
  const count = (keep: string[]) => (rows ?? []).filter(l => keep.includes(l.status)).length;

  async function find(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg("Starting…");
    const body = JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)));
    const { data } = await supabase.auth.getSession();
    try {
      const res = await fetch("/api/run", { method: "POST", body, headers: { authorization: `Bearer ${data.session?.access_token}` } });
      setMsg(res.ok ? "Started. Come back in about 5 minutes and press Refresh." : `Could not start: ${await res.text()}`);
    } catch { setMsg("Could not reach the server. This button works on the deployed site."); }
    setBusy(false);
  }
  const stat = (label: string, n: number) => <div className="rounded border bg-white p-4"><div className="text-2xl font-semibold">{n}</div><div className="text-sm">{label}</div></div>;

  return <main className="mx-auto max-w-3xl space-y-6 p-6">
    <div className="flex items-center gap-2"><h1 className="mr-auto text-2xl font-semibold">Home</h1>
      <button className={box} onClick={() => { setMsg(""); load(); drafts.load(); logs.load(); }}>Refresh</button>
      <button className={box} onClick={async () => { await supabase.auth.signOut(); router.replace("/login"); }}>Sign out</button></div>
    <p role="status">{msg || drafts.msg || logs.msg}</p>
    <form onSubmit={find} className="flex flex-wrap gap-2 rounded border bg-white p-4">
      <input name="type" className={box} maxLength={60} placeholder="Business type, e.g. dental clinic" aria-label="Business type" />
      <input name="area" className={box} maxLength={60} placeholder="Area, e.g. Jadavpur" aria-label="Area" />
      <button disabled={busy} className="rounded bg-[#14213d] px-5 py-2 font-semibold text-white">Find new clients</button>
    </form>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {stat("Drafts to review", drafts.rows?.length ?? 0)}{stat("Awaiting reply", count(["contacted"]))}
      {stat("Replied", count(["responded", "meeting_scheduled", "proposal_sent", "negotiation"]))}{stat("Won", count(["won"]))}</div>
    <Link href="/approvals" className="inline-block rounded bg-[#e8a317] px-5 py-2 font-semibold text-[#14213d]">Review drafts</Link>
    <section><h2 className="mb-2 font-semibold">Follow up today</h2>
      {!due.length ? <p>Nothing due.</p> : due.map(l => <div key={l.id} className="mb-2 flex items-center gap-2 rounded border bg-white p-3">
        <Link className="mr-auto underline" href={`/lead?id=${l.id}`}>{l.business_name}</Link><span className="text-sm">{nice(l.status)}</span>
        <button className={box} onClick={async () => { setMsg(await withdraw(l.id, false)); load(); drafts.load(); }}>Done</button></div>)}</section>
    <section><h2 className="mb-2 font-semibold">Recent runs</h2>
      {!logs.rows?.length ? <p>No runs yet.</p> : logs.rows.map(l => <p key={l.id} className="mb-1 break-words text-sm">{new Date(l.created_at).toLocaleString()}, {l.workflow}: {l.message}</p>)}</section>
  </main>;
}
