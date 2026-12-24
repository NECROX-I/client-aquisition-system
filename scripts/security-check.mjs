const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const get = path => fetch(url + path, { headers: { apikey: key } });
let bad = 0;
for (const t of ["profiles","leads","lead_research","lead_scores","outreach_drafts","follow_ups","activities","automation_logs"]) {
  const res = await get(`/rest/v1/${t}?select=*&limit=1`);
  const open = res.ok && (await res.json()).length > 0;
  const safe = !open && (res.ok || [401, 403].includes(res.status));
  if (!safe) bad++;
  console.log(t, open ? "EXPOSED to the public" : safe ? "no public rows" : `could not check (${res.status})`);
}
const auth = await (await get("/auth/v1/settings")).json();
if (!auth.disable_signup) bad++;
console.log(auth.disable_signup ? "New sign-ups are off" : "WARNING: turn off new user sign-ups in Supabase");
console.log(bad ? `${bad} problem(s) found` : "All checks passed");
