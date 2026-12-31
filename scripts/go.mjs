import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { createClient } from "@supabase/supabase-js";
import Papa from "papaparse";

let [type, area] = process.argv.slice(2);
if (!type || !area) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  type = (await rl.question("Business type (Enter = coaching institute): ")).trim() || "coaching institute";
  area = (await rl.question("Area (Enter = Salt Lake): ")).trim() || "Salt Lake";
  rl.close();
}

const run = (name, ...args) => {
  console.log(`\n--- ${name} ---`);
  if (spawnSync(process.execPath, [`scripts/${name}.mjs`, ...args], { stdio: "inherit" }).status !== 0) {
    console.log(`Stopped at ${name}. Copy the message above if you need help.`); process.exit(1);
  }
};
const file = `leads-ai-${`${type}-${area}`.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
rmSync(file, { force: true });
run("followups");
const queue = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { count } = await queue.from("outreach_drafts").select("*", { count: "exact", head: true }).eq("status", "pending");
if (count >= 10) { console.log(`${count} drafts are waiting. Review them before searching again.`); process.exit(0); }
run("discover-ai", type, area);

if (existsSync(file)) {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const { data: old, error } = await db.from("leads").select("website");
  if (error) throw new Error(error.message);
  const host = u => (u ?? "").toLowerCase().replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
  const known = new Set(old.map(l => host(l.website)));
  let added = 0;
  for (const row of Papa.parse(readFileSync(file, "utf8").replace(/^\ufeff/, ""), { header: true, skipEmptyLines: true }).data) {
    if (known.has(host(row.website))) continue;
    const lead = Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v || null]));
    const res = await db.from("leads").insert({ ...lead, source: "ai-search" });
    if (!res.error) added++;
    else if (res.error.code !== "23505") console.log(row.business_name, res.error.message);
  }
  console.log(`\nAdded ${added} new leads.`);
}
run("research");
run("draft");
console.log("\nDone. Open the Approval queue on your site.");
