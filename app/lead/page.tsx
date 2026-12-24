"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
const TEXT = ["business_name","industry","category","location","website","email","phone","service_interest"];
const box = "w-full rounded border border-slate-300 bg-white p-2";
type Row = Record<string, string | null>;

function Details() {
  const id = useSearchParams().get("id") ?? ""; const router = useRouter();
  const [lead, setLead] = useState<Row>(); const [history, setHistory] = useState<Row[]>([]); const [msg, setMsg] = useState("Loading…");
  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return router.replace("/login");
    const a = await supabase.from("leads").select("*").eq("id", id).maybeSingle();
    const b = await supabase.from("activities").select("*").eq("lead_id", id).order("created_at", { ascending: false });
    setLead(a.data ?? undefined); setHistory(b.data ?? []); setMsg(a.error?.message ?? b.error?.message ?? (a.data ? "" : "Lead not found."));
  }, [id, router]);
  useEffect(() => { load(); }, [load]);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v: Record<string, string | number | null> = {};
    new FormData(e.currentTarget).forEach((x, k) => { v[k] = String(x).trim() || null; });
    if (v.website && !/^https?:\/\//i.test(String(v.website))) v.website = "https://" + v.website;
    if (v.email) v.email = String(v.email).toLowerCase();
    v.location ??= "Kolkata";
    const { error } = await supabase.from("leads").update(v).eq("id", id);
    setMsg(!error ? "Saved." : error.code === "23505" ? "Another lead already has this name and location, or this email." : error.message);
  }
  async function addNote(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget;
    const detail = String(new FormData(form).get("detail")).trim(); if (!detail) return;
    const { error } = await supabase.from("activities").insert({ lead_id: id, type: "note", detail });
    if (error) return setMsg(error.message);
    await supabase.from("leads").update({ last_interaction_at: new Date().toISOString() }).eq("id", id);
    form.reset(); load();
  }
  const field = (name: string, type = "text") => <label key={name} className="text-sm capitalize">{name.replaceAll("_", " ")}
    <input className={box} name={name} type={type} min={type === "number" ? 0 : undefined} step="any" defaultValue={lead?.[name] ?? ""} required={name === "business_name"} /></label>;

  return <main className="mx-auto max-w-3xl p-6">
    <p role="status" className="mb-3">{msg}</p>
    {lead && <>
      <h1 className="mb-4 text-2xl font-semibold">{lead.business_name}</h1>
      <form onSubmit={save} className="grid gap-2 sm:grid-cols-2">
        {TEXT.map(f => field(f))}{field("deal_value", "number")}{field("next_follow_up", "date")}
        <label className="text-sm sm:col-span-2">Notes<textarea className={box} name="notes" rows={3} defaultValue={lead.notes ?? ""} /></label>
        <button className="rounded bg-[#14213d] p-2 text-white">Save changes</button>
      </form>
      <h2 className="mt-8 mb-2 font-semibold">History</h2>
      <form onSubmit={addNote} className="mb-3 flex gap-2"><input name="detail" aria-label="What happened" placeholder="What happened? e.g. Called, asked for a quote" className={box} /><button className="rounded border bg-white px-3">Add</button></form>
      {history.map(h => <p key={h.id} className="mb-2 whitespace-pre-wrap text-sm"><b>{new Date(h.created_at!).toLocaleString()} ({h.type}):</b> {h.detail}</p>)}
    </>}
  </main>;
}
export default function Page() { return <Suspense><Details /></Suspense>; }
