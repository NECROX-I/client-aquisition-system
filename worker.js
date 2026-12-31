// Starts the GitHub workflow for a signed-in admin. All other requests serve the website.
export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/api/run") return env.ASSETS.fetch(request);
    if (request.method !== "POST") return new Response("Use POST", { status: 405 });
    // Row Level Security returns this row only to an administrator.
    const check = await fetch(`${env.SUPABASE_URL}/rest/v1/profiles?select=id&is_admin=eq.true`, {
      headers: { apikey: env.SUPABASE_ANON_KEY, authorization: request.headers.get("authorization") ?? "" } });
    if (!check.ok || !(await check.json()).length) return new Response("Not allowed. Sign in again.", { status: 401 });
    const body = await request.json().catch(() => ({}));
    const text = v => String(v ?? "").trim().slice(0, 60);
    const res = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/actions/workflows/leads.yml/dispatches`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: "application/vnd.github+json", "user-agent": "elora-studio" },
      body: JSON.stringify({ ref: "main", inputs: { type: text(body.type), area: text(body.area) } }) });
    return res.ok ? new Response("ok") : new Response(`GitHub answered ${res.status}. Check the token and repository name.`, { status: 502 });
  },
};
