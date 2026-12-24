create type lead_status as enum ('new','researched','qualified','draft_generated','approved','contacted','responded','meeting_scheduled','proposal_sent','negotiation','won','lost');

create table profiles (id uuid primary key references auth.users on delete cascade, is_admin boolean not null default false,
 settings jsonb not null default '{"follow_up_days":[3,7,14]}', created_at timestamptz not null default now());
create table leads (id uuid primary key default gen_random_uuid(), business_name text not null check (length(trim(business_name))>0),
 industry text, category text, location text not null default 'Kolkata', website text, email text check (email is null or email like '%_@_%'), phone text,
 source text not null default 'manual', source_url text, status lead_status not null default 'new', service_interest text,
 deal_value numeric check (deal_value>=0), notes text, last_interaction_at timestamptz, next_follow_up date,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create unique index leads_name_loc on leads (lower(trim(business_name)), lower(trim(location)));
create unique index leads_email on leads (lower(email));
create index on leads (status); create index on leads (created_at); create index on leads (next_follow_up);
create table lead_research (id uuid primary key default gen_random_uuid(), lead_id uuid not null references leads on delete cascade,
 field text not null, value text, source_url text not null, researched_at timestamptz not null default now(), unique (lead_id,field,source_url));
create table lead_scores (id uuid primary key default gen_random_uuid(), lead_id uuid not null unique references leads on delete cascade,
 score int not null check (score between 0 and 100), reasons jsonb not null default '[]', scored_at timestamptz not null default now());
create table outreach_drafts (id uuid primary key default gen_random_uuid(), lead_id uuid not null references leads on delete cascade,
 kind text not null default 'email', subject text, body text not null,
 status text not null default 'pending' check (status in ('pending','approved','rejected','sent')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create unique index one_pending_draft on outreach_drafts (lead_id,kind) where status='pending';
create table follow_ups (id uuid primary key default gen_random_uuid(), lead_id uuid not null references leads on delete cascade,
 sequence int not null, due_date date not null, done boolean not null default false,
 draft_id uuid references outreach_drafts on delete set null, created_at timestamptz not null default now(), unique (lead_id,sequence));
create index on follow_ups (due_date) where not done;
create table activities (id uuid primary key default gen_random_uuid(), lead_id uuid not null references leads on delete cascade,
 type text not null, detail text, created_at timestamptz not null default now());
create index on activities (lead_id, created_at);
create table automation_logs (id uuid primary key default gen_random_uuid(), workflow text not null,
 status text not null check (status in ('running','success','partial','failed')), message text, created_at timestamptz not null default now());

create function touch() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
create trigger t before update on leads for each row execute function touch();
create trigger t before update on outreach_drafts for each row execute function touch();

create function is_admin() returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.profiles where id=auth.uid() and is_admin) $$;

do $$ declare t text; begin
 foreach t in array array['profiles','leads','lead_research','lead_scores','outreach_drafts','follow_ups','activities','automation_logs'] loop
  execute format('alter table %I enable row level security',t);
  execute format('create policy admin_all on %I for all to authenticated using (public.is_admin()) with check (public.is_admin())',t);
  execute format('grant select,insert,update,delete on %I to authenticated, service_role',t);
 end loop; end $$;
