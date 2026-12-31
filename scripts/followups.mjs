import { createClient } from "@supabase/supabase-js";
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const day = d => new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const SIGN = "\n\nELORA Studio\nhttps://elora--studio.vercel.app\ncontact.elorastudio@gmail.com\n\nIf this isn't useful, just tell me and I won't contact you again.";

// Stop reminders for anyone who has replied, been closed or moved on.
for (const f of must(await db.from("follow_ups").select("id,lead_id,leads!inner(status)").eq("done", false).neq("leads.status", "contacted"))) {
  must(await db.from("follow_ups").update({ done: true }).eq("id", f.id));
  must(await db.from("leads").update({ next_follow_up: null }).eq("id", f.lead_id));
}

const days = must(await db.from("profiles").select("settings").eq("is_admin", true).limit(1))[0]?.settings?.follow_up_days ?? [3, 7, 14];
const leads = must(await db.from("leads").select("id,business_name,outreach_drafts(kind,subject,status,updated_at),follow_ups(id,sequence,draft_id,done)").eq("status", "contacted"));
let made = 0;
for (const lead of leads) {
  const sent = lead.outreach_drafts.filter(d => d.status === "sent").sort((a, b) => a.updated_at.localeCompare(b.updated_at));
  const n = sent.length;
  if (!n) continue;
  must(await db.from("follow_ups").update({ done: true }).eq("lead_id", lead.id).lt("sequence", n <= days.length ? n : n + 1));
  if (n > days.length) { must(await db.from("leads").update({ next_follow_up: null }).eq("id", lead.id)); continue; }
  if (lead.follow_ups.some(f => f.sequence === n && f.done)) continue;
  const due = day(Date.parse(sent[n - 1].updated_at) + days[n - 1] * 864e5);
  must(await db.from("follow_ups").upsert({ lead_id: lead.id, sequence: n, due_date: due }, { onConflict: "lead_id,sequence", ignoreDuplicates: true }));
  must(await db.from("leads").update({ next_follow_up: due }).eq("id", lead.id));
  const made_before = lead.follow_ups.some(f => f.sequence === n && f.draft_id);
  if (made_before || due > day(Date.now()) || lead.outreach_drafts.some(d => d.status === "pending" || d.status === "approved")) continue;
  const last = n === days.length;
  const body = `Hello ${lead.business_name} team,\n\n${last ? "This is my last follow-up. If the timing isn't right, no problem at all." : "I'm following up on my earlier message. Would a short chat this week be useful?"}` + SIGN;
  const draft = must(await db.from("outreach_drafts").insert({ lead_id: lead.id, kind: sent[0].kind, body,
    subject: "Following up: " + (sent[0].subject ?? "") }).select("id").single());
  must(await db.from("follow_ups").update({ draft_id: draft.id }).eq("lead_id", lead.id).eq("sequence", n));
  made++;
}
const message = `Checked ${leads.length} contacted leads, wrote ${made} follow-up drafts.`;
must(await db.from("automation_logs").insert({ workflow: "follow-ups", status: "success", message }));
console.log(message);
