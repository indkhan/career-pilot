-- CVCraft — Initial Schema
-- Run this in the Supabase SQL editor

-- ============================================================
-- PROFILES
-- ============================================================
create table profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  created_at      timestamptz default now(),
  updated_at      timestamptz default now(),

  -- Basic info
  full_name       text not null,
  email           text not null,
  phone           text,
  location        text,
  linkedin_url    text,
  github_url      text,
  portfolio_url   text,

  -- CV sections (stored as JSONB for flexibility)
  education       jsonb default '[]',
  experience      jsonb default '[]',
  skills          jsonb default '[]',
  languages       jsonb default '[]',
  projects        jsonb default '[]',
  publications    jsonb default '[]',
  conferences     jsonb default '[]',
  certifications  jsonb default '[]',
  extras          jsonb default '[]',

  -- Cover letter source material
  -- shape: { origin, motivation, turning_points[], values[], proudest_moment, working_style }
  life_story      jsonb default '{}',

  -- Freemium
  generation_credits integer default 3,
  credits_reset_at   timestamptz default (now() + interval '1 month')
);

alter table profiles enable row level security;
create policy "Users can read own profile"
  on profiles for select using (auth.uid() = id);
create policy "Users can insert own profile"
  on profiles for insert with check (auth.uid() = id);
create policy "Users can update own profile"
  on profiles for update using (auth.uid() = id);

-- ============================================================
-- APPLICATIONS
-- ============================================================
create table applications (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz default now(),
  updated_at      timestamptz default now(),
  user_id         uuid not null references profiles(id) on delete cascade,

  -- Job info
  job_title       text,
  company_name    text,
  job_description text,
  jd_file_path    text,

  -- Agent outputs
  jd_parsed       jsonb,
  company_data    jsonb,
  gap_analysis    jsonb,
  agreed_changes  jsonb,
  tone            text check (tone in ('formal','conversational','technical')),
  cv_language     text,
  cl_language     text,

  -- Generated outputs
  cv_pdf_path     text,
  cl_pdf_path     text,
  cv_latex        text,
  cl_text         text,

  -- State
  status          text default 'created'
    check (status in ('created','briefing','negotiating','generating','done','error')),
  error_message   text,
  credit_used     boolean default false
);

alter table applications enable row level security;
create policy "Users can CRUD own applications"
  on applications for all using (auth.uid() = user_id);

create index on applications(user_id, created_at desc);
create index on applications(created_at);

-- ============================================================
-- PROPOSALS
-- ============================================================
create table proposals (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz default now(),
  application_id  uuid not null references applications(id) on delete cascade,
  user_id         uuid not null references profiles(id) on delete cascade,

  section_name    text not null
    check (section_name in ('summary','experience','skills','projects')),
  before_text     text not null,
  after_text      text not null,
  reasoning       text not null,
  impact          text not null
    check (impact in ('CRITICAL','RECOMMENDED','POLISH')),
  keywords_added  text[],

  -- User response
  status          text check (status in ('pending','accepted','rejected','overridden')),
  override_text   text,
  final_text      text
);

alter table proposals enable row level security;
create policy "Users can CRUD own proposals"
  on proposals for all using (auth.uid() = user_id);

-- ============================================================
-- AUTO-UPDATE updated_at
-- ============================================================
create or replace function update_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at
  before update on profiles
  for each row execute function update_updated_at();

create trigger applications_updated_at
  before update on applications
  for each row execute function update_updated_at();

-- ============================================================
-- 24-HOUR APPLICATION TTL (pg_cron)
-- Run once manually after enabling pg_cron extension:
--   create extension if not exists pg_cron;
-- Then:
-- ============================================================
-- select cron.schedule(
--   'delete-old-applications',
--   '0 * * * *',
--   $$
--     delete from applications
--     where created_at < now() - interval '24 hours';
--   $$
-- );
