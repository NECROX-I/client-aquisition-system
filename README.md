# ELORA Studio CRM: Phase 1
Static Next.js app on Cloudflare Workers; data and login in Supabase. Needs Node 22+.

## Setup
1. GitHub: create a private repository and push this folder.
2. Supabase: create a free project (Mumbai region is closest to Kolkata).
3. SQL Editor: paste and run `supabase/migrations/001_init.sql`.
4. Authentication: turn OFF "Allow new users to sign up". Then Users > Add user (your email, strong password, auto-confirm).
5. Make that user admin in the SQL Editor:
   `insert into profiles (id,is_admin) select id,true from auth.users where email='contact.elorastudio@gmail.com';`
6. Copy `.env.example` to `.env.local`. Both values are in Supabase under Project Settings (Project URL, and the anon or publishable key).
7. `npm install`, then `npm run dev`, open http://localhost:3000/login
8. Deploy: `npx wrangler login` (free Cloudflare account), then `npm run deploy`. You get a workers.dev link.

Never put the service-role (secret) key in this app. It will go only into GitHub Actions secrets in Phase 5, with the Gemini key.

## Structure and plan
- `app/` screens, `lib/` Supabase client, `supabase/migrations/` database; later `scripts/` and `.github/workflows/` for automation
- Phase 2: add leads, CSV import/export, list, filters
- Phase 3: website research (robots.txt respected), scoring, Gemini summaries
- Phase 4: drafts, approval queue, manual send through Gmail
- Phase 5: daily GitHub Actions for leads and follow-ups, logs
- Phase 6: security review and final docs

Note: free Supabase projects can pause after a period of inactivity; restore from the Supabase dashboard.
# client-aquisition-system
# client-aquisition-system
# client-aquisition-system
