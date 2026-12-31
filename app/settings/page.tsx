"use client";
import { supabase } from "@/lib/supabase";
import { box, nice, useRows } from "@/lib/crm";
type S = { follow_up_days?: number[]; qualify_score?: number; score_weights?: Record<string, number> };
const WEIGHTS = { no_website: 20, poor_website: 15, weak_presence: 10, industry: 15, need: 20, contact: 10, strong: 10 };
export default function Settings() {
  const { rows, msg, setMsg } = useRows<{ id: string; settings: S }>(() => supabase.from("profiles").select("id,settings").eq("is_admin", true).limit(1));
  const me = rows?.[0]; const s = me?.settings ?? {};
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    const days = String(f.get("days")).split(",").map(Number);
    if (days.some(d => !Number.isInteger(d) || d < 1)) return setMsg("Follow-up days must be whole numbers, like 3,7,14.");
    const settings = { follow_up_days: days, qualify_score: Number(f.get("qualify")), score_weights: Object.fromEntries(Object.keys(WEIGHTS).map(k => [k, Number(f.get(k))])) };
    const { data, error } = await supabase.from("profiles").update({ settings }).eq("id", me!.id).select("id");
    setMsg(error?.message ?? (data?.length ? "Saved. Applies from the next run." : "Not saved."));
  }
  async function backup() {
    const data: Record<string, unknown[]> = {};
    for (const t of ["leads","lead_research","lead_scores","outreach_drafts","follow_ups","activities","automation_logs","profiles"]) {
      data[t] = [];
      for (let i = 0; ; i += 1000) {
        const r = await supabase.from(t).select("*").order("id").range(i, i + 999);
        if (r.error) return setMsg(r.error.message);
        data[t].push(...r.data); if (r.data.length < 1000) break;
      }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
    a.download = "elora-backup.json"; a.click(); URL.revokeObjectURL(a.href);
  }
  const num = (name: string, label: string, value: number) => <label key={name} className="block text-sm capitalize">{label}<input className={box + " block w-full"} type="number" min={0} max={100} required name={name} defaultValue={value} /></label>;
  return <main className="mx-auto max-w-md p-6"><h1 className="mb-4 text-2xl font-semibold">Settings</h1><p role="status">{msg}</p>
    {!rows ? <p>Loading…</p> : me && <form onSubmit={save} className="space-y-3">
      <label className="block text-sm">Follow-up days<input className={box + " block w-full"} name="days" required defaultValue={(s.follow_up_days ?? [3, 7, 14]).join(",")} /></label>
      {num("qualify", "Qualifying score", s.qualify_score ?? 50)}
      <h2 className="font-semibold">Scoring points</h2>
      {Object.entries(WEIGHTS).map(([k, v]) => num(k, nice(k), s.score_weights?.[k] ?? v))}
      <button className="rounded bg-[#14213d] px-4 py-2 text-white">Save</button> <button type="button" onClick={backup} className={box}>Download backup</button></form>}</main>;
}
