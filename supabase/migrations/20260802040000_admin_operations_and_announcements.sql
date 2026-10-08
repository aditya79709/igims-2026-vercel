-- Professional administration support. These tables remain server-only; the
-- public website receives active announcement fields through a Vercel server
-- function rather than direct database access.

create table if not exists public.site_announcements (
  id uuid primary key default gen_random_uuid(),
  message text not null,
  tone text not null default 'info',
  link_label text,
  link_url text,
  is_active boolean not null default true,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint site_announcements_message_check
    check (char_length(trim(message)) between 1 and 280),
  constraint site_announcements_tone_check
    check (tone in ('info', 'important', 'urgent', 'success')),
  constraint site_announcements_link_label_check
    check (link_label is null or char_length(trim(link_label)) between 1 and 40),
  constraint site_announcements_link_url_check
    check (link_url is null or (left(link_url, 1) = '/' and left(link_url, 2) <> '//')),
  constraint site_announcements_link_pair_check
    check ((link_label is null) = (link_url is null)),
  constraint site_announcements_schedule_check
    check (ends_at is null or ends_at > starts_at)
);

create index if not exists site_announcements_active_schedule_idx
  on public.site_announcements (is_active, starts_at desc, ends_at);

drop trigger if exists site_announcements_set_updated_at on public.site_announcements;
create trigger site_announcements_set_updated_at
before update on public.site_announcements
for each row execute function public.set_registration_updated_at();

alter table public.site_announcements enable row level security;
alter table public.site_announcements force row level security;
revoke all privileges on table public.site_announcements from public, anon, authenticated;
grant all privileges on table public.site_announcements to service_role;

create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  target_type text not null,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint admin_audit_log_action_check
    check (char_length(action) between 3 and 80),
  constraint admin_audit_log_target_type_check
    check (target_type in ('session', 'registration', 'announcement')),
  constraint admin_audit_log_details_check
    check (jsonb_typeof(details) = 'object')
);

create index if not exists admin_audit_log_created_at_idx
  on public.admin_audit_log (created_at desc);

alter table public.admin_audit_log enable row level security;
alter table public.admin_audit_log force row level security;
revoke all privileges on table public.admin_audit_log from public, anon, authenticated;
grant all privileges on table public.admin_audit_log to service_role;

comment on table public.site_announcements is
  'Server-managed messages displayed to website visitors through a filtered server function.';
comment on table public.admin_audit_log is
  'Server-only append-style record of sensitive administrator actions.';
