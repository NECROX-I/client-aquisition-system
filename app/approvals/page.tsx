"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Draft = { id: string; lead_id: string; kind: string; subject: string | null; body: string; status: string;
  leads: { business_name: string; email: string | null; phone: string | null; website: string | null; status: string;
    lead_scores: { score: number; reasons: string[] } | null; lead_research: { field: string; value: string; source_url: string }[] } };
const btn = "rounded border border-slate-300 bg-white px-3 py-2";

export default function Approvals() {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Draft[]>();
  const [msg, setMsg] = useState("");
  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return router.replace("/login");
    const { data, error } = await supabase.from("outreach_drafts")
      .select("*,leads(business_name,email,phone,website,status,lead_scores(score,reasons),lead_research(field,value,source_url))")
      .in("status", ["pending", "approved"]).order("created_at");
    if (error) setMsg(error.message);
    setDrafts((data ?? []) as unknown as Draft[]);
  }, [router]);
  useEffect(() => { load(); }, [load]);

  return <main className="mx-auto max-w-3xl p-6">
    <h1 className="mb-4 text-2xl font-semibold">Drafts</h1>
    {msg && <p role="status" className="mb-3">{msg}</p>}
    {!drafts ? <p>Loading…</p> : !drafts.length ? <p>Nothing to review. Press Find new clients on Home.</p> :
      drafts.map(d => <Card key={d.id + d.status} draft={d} done={async m => { setMsg(m); await load(); }} />)}
  </main>;
}

function Card({ draft: d, done }: { draft: Draft; done: (m: string) => Promise<void> }) {
  const [subject, setSubject] = useState(d.subject ?? "");
  const [body, setBody] = useState(d.body);
  const [focus, setFocus] = useState("");
  const [busy, setBusy] = useState(false);
  const lead = d.leads, approved = d.status === "approved";

  async function run(label: string, work: () => Promise<void>) {
    setBusy(true);
    try { await work(); await done(`${label}: ${lead.business_name}`); }
    catch (e) { await done((e as Error).message); }
    setBusy(false);
  }
  async function setDraft(values: Record<string, string>) {
    const { data, error } = await supabase.from("outreach_drafts").update(values).eq("id", d.id).eq("status", d.status).select("id");
    if (error) throw error;
    if (!data.length) throw new Error("This draft changed elsewhere. The list has been refreshed.");
  }
  async function setLead(values: Record<string, string>) {
    const { error } = await supabase.from("leads").update(values).eq("id", d.lead_id);
    if (error) throw error;
  }
  const sent = () => run("Marked as sent", async () => {
    if (!window.confirm("Have you actually sent this message?")) throw new Error("Not marked as sent.");
    await setDraft({ status: "sent" });
    const early = ["new", "researched", "qualified", "draft_generated", "approved"].includes(lead.status);
    await setLead({ last_interaction_at: new Date().toISOString(), ...(early && { status: "contacted" }) });
    const { error } = await supabase.from("activities").insert({ lead_id: d.lead_id, type: "sent", detail: `${subject}\n\n${body}` });
    if (error) throw error;
  });
  let digits = (lead.phone ?? "").replace(/\D/g, "").replace(/^0/, "");
  if (digits.length === 10) digits = "91" + digits;
  const whatsapp = /^91[6-9]\d{9}$/.test(digits) ? `https://wa.me/${digits}?text=${encodeURIComponent(body)}` : "";
  const gmail = "https://mail.google.com/mail/?" + new URLSearchParams({ view: "cm", fs: "1", to: lead.email ?? "", su: subject, body });

  return <article className="mb-6 space-y-2 rounded border bg-white p-4">
    <h2 className="font-semibold">{lead.business_name}: {d.kind}, {approved ? "approved" : "waiting for review"}</h2>
    <p className="text-sm">{[lead.email, lead.phone, lead.website].filter(Boolean).join(", ") || "No contact details recorded"}</p>
    <details className="text-sm"><summary>Score {lead.lead_scores?.score ?? "not yet calculated"} and research</summary>
      {lead.lead_scores?.reasons.map(r => <p key={r}>{r}</p>)}
      {lead.lead_research.map(r => <p key={r.field + r.source_url} className="break-words"><b>{r.field.replaceAll("_", " ")}:</b> {r.value} ({r.source_url})</p>)}</details>
    {d.kind === "email" && <input aria-label="Subject" readOnly={approved} value={subject} onChange={e => setSubject(e.target.value)} className={btn + " w-full"} />}
    <textarea aria-label="Message" readOnly={approved} value={body} onChange={e => setBody(e.target.value)} rows={12} className={btn + " w-full"} />
    <div className="flex flex-wrap gap-2">
      {approved ? <>
        {d.kind === "email" && <a className={btn} href={gmail} target="_blank" rel="noreferrer">Open in Gmail</a>}
        {whatsapp && <a className={btn} href={whatsapp} target="_blank" rel="noreferrer">Open in WhatsApp</a>}
        <button className={btn} onClick={() => navigator.clipboard.writeText(body).then(() => done("Message copied"), () => done("Could not copy. Select the text instead."))}>Copy message</button>
        <button className={btn} disabled={busy} onClick={sent}>Mark as sent</button>
        <button className={btn} disabled={busy} onClick={() => run("Back in review", () => setDraft({ status: "pending" }))}>Edit again</button>
      </> : <>
        <button className={btn} disabled={busy || !body.trim()} onClick={() => run("Approved", async () => { await setDraft({ subject, body, status: "approved" }); if (lead.status === "draft_generated") await setLead({ status: "approved" }); })}>Approve</button>
        <button className={btn} disabled={busy} onClick={() => run("Saved", () => setDraft({ subject, body }))}>Save edits</button>
      </>}
      <button className={btn} disabled={busy} onClick={() => run("Rejected", () => setDraft({ status: "rejected" }))}>Reject</button>
      <select aria-label="Focus for new draft" className={btn} value={focus} onChange={e => setFocus(e.target.value)}>
        <option value="">Same focus</option><option value="website improvement">Website</option><option value="branding">Branding</option><option value="business automation">Automation</option></select>
      <button className={btn} disabled={busy} onClick={() => run("Queued for the next run", async () => {
        await setDraft({ status: "rejected" }); await setLead({ status: "qualified", ...(focus && { service_interest: focus }) }); })}>Regenerate</button>
      <button className={btn + " text-red-700"} disabled={busy} onClick={() => {
        if (window.confirm(`Permanently delete ${lead.business_name}, with its research, drafts and history?`)) run("Deleted", async () => {
          const { error } = await supabase.from("leads").delete().eq("id", d.lead_id);
          if (error) throw error;
        });
      }}>Delete lead</button>
    </div>
  </article>;
}
