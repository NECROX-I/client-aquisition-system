"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
export const STAGES = ["new","researched","qualified","draft_generated","approved","contacted","responded","meeting_scheduled","proposal_sent","negotiation","won","lost"];
export const nice = (s: string) => s.replaceAll("_", " ");
export const box = "rounded border border-slate-300 bg-white p-2";
export function useRows<T>(query: () => PromiseLike<{ data: unknown; error: { message: string } | null }>) {
  const router = useRouter(); const [rows, setRows] = useState<T[]>(); const [msg, setMsg] = useState("");
  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return router.replace("/login");
    const { data, error } = await query();
    if (error) setMsg(error.message);
    setRows((data ?? []) as T[]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);
  useEffect(() => { load(); }, [load]);
  return { rows, msg, setMsg, load };
}
export async function withdraw(leadId: string, allDrafts: boolean) {
  const open = await supabase.from("follow_ups").select("draft_id").eq("lead_id", leadId).eq("done", false);
  if (open.error) return open.error.message;
  let drafts = supabase.from("outreach_drafts").update({ status: "rejected" }).eq("lead_id", leadId).in("status", ["pending", "approved"]);
  if (!allDrafts) drafts = drafts.in("id", open.data.map(f => f.draft_id).filter(Boolean));
  const results = await Promise.all([drafts,
    supabase.from("follow_ups").update({ done: true }).eq("lead_id", leadId),
    supabase.from("leads").update({ next_follow_up: null }).eq("id", leadId)]);
  return results.find(r => r.error)?.error?.message ?? "";
}
export async function setStatus(id: string, from: string, to: string) {
  const { error } = await supabase.from("leads").update({ status: to }).eq("id", id);
  if (error) return error.message;
  const log = await supabase.from("activities").insert({ lead_id: id, type: "status", detail: `${from} to ${to}` });
  if (STAGES.indexOf(to) > STAGES.indexOf("contacted")) return await withdraw(id, true);
  return log.error?.message ?? "";
}
