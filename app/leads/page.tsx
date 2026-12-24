"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Papa from "papaparse";
import { supabase } from "@/lib/supabase";

const STAGES = ["new","researched","qualified","draft_generated","approved","contacted","responded","meeting_scheduled","proposal_sent","negotiation","won","lost"];
const FIELDS = ["business_name","industry","category","location","website","email","phone","source_url","notes"] as const;
type Lead = Record<(typeof FIELDS)[number], string | null> & { id: string; status: string; source: string;
  lead_scores?: { score: number; reasons: string[] } | null; lead_research?: { field: string; value: string; source_url: string }[] };
const host = (u?: string | null) => (u ?? "").toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "");
// Shared pages on these sites belong to different businesses, so compare the full address.
const siteKey = (u?: string | null) => /^(facebook|instagram|justdial|indiamart|sites\.google)\./.test(host(u)) ? host(u) : host(u).split("/")[0];

function clean(row: Record<string, string>, source: string) {
  const v = Object.fromEntries(FIELDS.map(f => [f, String(row[f] ?? "").trim() || null])) as Record<string, string | null>;
  if (v.website && !/^https?:\/\//i.test(v.website)) v.website = "https://" + v.website;
  v.email = v.email?.toLowerCase() ?? null;
  v.location = v.location ?? "Kolkata";
  return { ...v, source };
}

export default function Leads() {
  const router = useRouter();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [q, setQ] = useState(""); const [status, setStatus] = useState(""); const [web, setWeb] = useState("");

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return router.replace("/login");
    const all: Lead[] = [];
    for (let i = 0; ; i += 1000) {
      const { data, error } = await supabase.from("leads").select("*,lead_scores(score,reasons),lead_research(field,value,source_url)").order("created_at", { ascending: false }).order("id").range(i, i + 999);
      if (error) { setMsg(error.message); break; }
      all.push(...(data as Lead[]));
      if (data.length < 1000) break;
    }
    setLeads(all); setLoading(false);
  }, [router]);
  useEffect(() => { load(); }, [load]);

  async function save(rows: Record<string, string>[], source: string) {
    setBusy(true); setMsg("Saving…");
    const sites = new Set(leads.map(l => siteKey(l.website)).filter(Boolean));
    let added = 0, dup = 0; const bad: string[] = [];
    for (const [i, row] of rows.entries()) {
      const lead = clean(row, source) as Record<string, string | null>;
      const site = siteKey(lead.website);
      if (!lead.business_name) { bad.push(`row ${i + 1}: no business_name`); continue; }
      if (site && sites.has(site)) { dup++; continue; }
      const { error } = await supabase.from("leads").insert(lead as never);
      if (!error) { added++; if (site) sites.add(site); }
      else if (error.code === "23505") dup++;
      else bad.push(`row ${i + 1}: ${error.message}`);
    }
    setMsg(`Added ${added}. Duplicates skipped: ${dup}. Failed: ${bad.length}. ${bad.slice(0, 3).join("; ")}`);
    await load(); setBusy(false);
    return added;
  }

  async function move(l: Lead, next: string) {
    const { error } = await supabase.from("leads").update({ status: next }).eq("id", l.id);
    if (error) return setMsg(error.message);
    const log = await supabase.from("activities").insert({ lead_id: l.id, type: "status", detail: `${l.status} to ${next}` });
    if (log.error) setMsg(log.error.message);
    setLeads(all => all.map(x => x.id === l.id ? { ...x, status: next } : x));
  }

  async function remove(ids: string[]) {
    if (!ids.length || !window.confirm(`Permanently delete ${ids.length} lead(s), with their research, drafts and history?`)) return;
    setBusy(true);
    let failed = "";
    for (let i = 0; i < ids.length && !failed; i += 100) {
      const { error } = await supabase.from("leads").delete().in("id", ids.slice(i, i + 100));
      if (error) failed = error.message;
    }
    setMsg(failed || `Deleted ${ids.length} lead(s).`);
    setPicked([]); await load(); setBusy(false);
  }

  const shown = leads.filter(l =>
    (status ? l.status === status : l.status !== "lost") && (!web || (web === "yes") === !!l.website) &&
    [l.business_name, l.industry, l.category, l.location].join(" ").toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (b.lead_scores?.score ?? -1) - (a.lead_scores?.score ?? -1));

  function download() {
    const csv = Papa.unparse(shown.map(l => Object.fromEntries([...FIELDS, "status", "source"].map(f => [f, l[f as keyof Lead]]))), { escapeFormulae: true });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" }));
    a.download = "elora-leads.csv"; a.click(); URL.revokeObjectURL(a.href);
  }

  const selected = shown.filter(l => picked.includes(l.id)).map(l => l.id);
  const box = "rounded border border-slate-300 bg-white p-2";
  return <main className="mx-auto max-w-5xl p-6">
    <h1 className="mb-4 text-2xl font-semibold">Leads</h1>
    <form className="grid gap-2 sm:grid-cols-3" onSubmit={async e => {
      e.preventDefault(); const form = e.currentTarget;
      if (await save([Object.fromEntries(new FormData(form)) as Record<string, string>], "manual")) form.reset();
    }}>
      {FIELDS.map(f => <input key={f} name={f} className={box} required={f === "business_name"} type={f === "email" ? "email" : "text"}
        placeholder={f.replace("_", " ")} aria-label={f.replace("_", " ")} />)}
      <button disabled={busy || loading} className="rounded bg-[#14213d] p-2 text-white">Add lead</button>
    </form>
    <div className="my-4 flex flex-wrap items-center gap-2">
      <label className="text-sm">Import CSV <input type="file" accept=".csv" disabled={busy || loading} onChange={e => {
        const input = e.target, file = input.files?.[0]; if (!file) return;
        Papa.parse<Record<string, string>>(file, { header: true, skipEmptyLines: "greedy",
          transformHeader: h => h.trim().toLowerCase().replaceAll(" ", "_"),
          complete: r => { save(r.data, "csv"); input.value = ""; }, error: err => setMsg(err.message) });
      }} /></label>
      <button onClick={download} disabled={!shown.length} className={box}>Export CSV</button>
    </div>
    {msg && <p role="status" className="mb-3">{msg}</p>}
    <div className="mb-3 flex flex-wrap gap-2">
      <input className={box} placeholder="Search name, industry, area" aria-label="Search" value={q} onChange={e => setQ(e.target.value)} />
      <select className={box} aria-label="Status" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">All except lost</option>{STAGES.map(s => <option key={s} value={s}>{s.replaceAll("_", " ")}</option>)}</select>
      <select className={box} aria-label="Website" value={web} onChange={e => setWeb(e.target.value)}>
        <option value="">Any website</option><option value="yes">Has website</option><option value="no">No website recorded</option></select>
      <button className={box} disabled={busy || !selected.length} onClick={() => remove(selected)}>Delete selected ({selected.length})</button>
    </div>
    {loading ? <p>Loading…</p> : !shown.length ? <p>No leads to show. Add one above or import a CSV.</p> :
      <div className="overflow-x-auto"><table className="w-full bg-white text-left text-sm">
        <thead><tr><th className="p-2"><input type="checkbox" aria-label="Select all shown" checked={selected.length === shown.length}
          onChange={e => setPicked(e.target.checked ? shown.map(l => l.id) : [])} /></th>{["Business","Industry","Location","Contact","Score","Status"].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead>
        <tbody>{shown.map(l => <tr key={l.id} className="border-t">
          <td className="p-2"><input type="checkbox" aria-label={`Select ${l.business_name}`} checked={picked.includes(l.id)}
            onChange={e => setPicked(p => e.target.checked ? [...p, l.id] : p.filter(id => id !== l.id))} /></td>
          <td className="p-2">{l.website && /^https?:/i.test(l.website) ? <a className="underline" href={l.website} target="_blank" rel="noreferrer">{l.business_name}</a> : l.business_name} <Link className="ml-2 text-slate-500 underline" href={`/lead?id=${l.id}`}>Details</Link></td>
          <td className="p-2">{l.industry}</td><td className="p-2">{l.location}</td>
          <td className="p-2">{[l.phone, l.email].filter(Boolean).join(", ")}</td>
          <td className="p-2">{l.lead_scores ? <details><summary>{l.lead_scores.score}</summary>
            {l.lead_scores.reasons.map(x => <p key={x}>{x}</p>)}
            {l.lead_research?.map(x => <p key={x.field + x.source_url} className="mt-1 break-words"><b>{x.field.replaceAll("_", " ")}:</b> {x.value} <span className="text-slate-500">({x.source_url})</span></p>)}
          </details> : "Not yet"}</td>
          <td className="p-2"><select className={box} aria-label={`Status of ${l.business_name}`} value={l.status} onChange={e => move(l, e.target.value)}>
            {STAGES.map(s => <option key={s} value={s}>{s.replaceAll("_", " ")}</option>)}</select></td>
        </tr>)}</tbody></table></div>}
  </main>;
}
