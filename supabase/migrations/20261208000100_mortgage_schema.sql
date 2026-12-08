begin;

create schema if not exists private;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role text not null default 'applicant' check (role in ('reviewer', 'applicant'))
);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  applicant_name text not null,
  status text not null default 'draft' check (status in ('draft', 'in_review', 'approved', 'rejected')),
  created_by uuid not null default auth.uid() references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  doc_type text not null check (doc_type in ('id', 'paystub', 'bank_statement')),
  storage_path text not null unique,
  extraction_status text not null default 'pending' check (extraction_status in ('pending', 'done', 'failed')),
  check (storage_path = application_id::text || '/' || id::text || '.pdf')
);

create table public.extractions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents (id) on delete cascade,
  fields jsonb not null,
  confidence jsonb not null,
  model text not null,
  created_at timestamptz not null default now()
);

create table public.flags (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  rule_code text not null,
  severity text not null check (severity in ('high', 'medium', 'low')),
  message text not null,
  evidence jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open', 'resolved', 'overridden')),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_note text,
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete restrict,
  actor_id uuid not null references auth.users (id) on delete restrict,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index applications_created_by_idx on public.applications (created_by);
create index documents_application_id_idx on public.documents (application_id);
create index extractions_document_id_idx on public.extractions (document_id);
create index flags_application_id_idx on public.flags (application_id);
create index audit_log_application_id_idx on public.audit_log (application_id);

create function private.set_application_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger set_application_updated_at before update on public.applications
for each row execute function private.set_application_updated_at();

create function private.create_signup_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), 'applicant');
  return new;
end;
$$;
revoke all on function private.create_signup_profile() from public, anon, authenticated;
create trigger create_signup_profile after insert on auth.users
for each row execute function private.create_signup_profile();
insert into public.profiles (id, full_name)
select id, coalesce(raw_user_meta_data ->> 'full_name', '') from auth.users;

-- Read the caller's role without recursively applying the profiles policy.
create function private.is_reviewer() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'reviewer'
  );
$$;
revoke all on function private.is_reviewer() from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_reviewer() to authenticated;

alter table public.profiles enable row level security;
alter table public.applications enable row level security;
alter table public.documents enable row level security;
alter table public.extractions enable row level security;
alter table public.flags enable row level security;
alter table public.audit_log enable row level security;

revoke all on public.profiles, public.applications, public.documents, public.extractions,
  public.flags, public.audit_log from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.profiles, public.applications,
  public.documents, public.extractions, public.flags to authenticated, service_role;
grant select, insert on public.audit_log to authenticated, service_role;

create policy reviewer_profiles on public.profiles for all to authenticated
using ((select private.is_reviewer())) with check ((select private.is_reviewer()));
create policy reviewer_applications on public.applications for all to authenticated
using ((select private.is_reviewer())) with check ((select private.is_reviewer()));
create policy reviewer_documents on public.documents for all to authenticated
using ((select private.is_reviewer())) with check ((select private.is_reviewer()));
create policy reviewer_extractions on public.extractions for all to authenticated
using ((select private.is_reviewer())) with check ((select private.is_reviewer()));
create policy reviewer_flags on public.flags for all to authenticated
using ((select private.is_reviewer())) with check ((select private.is_reviewer()));

create policy read_own_applications on public.applications for select to authenticated
using (created_by = (select auth.uid()));
create policy create_own_drafts on public.applications for insert to authenticated
with check (created_by = (select auth.uid()) and status = 'draft');
create policy read_own_documents on public.documents for select to authenticated
using (exists (
  select 1 from public.applications a
  where a.id = application_id and a.created_by = (select auth.uid())
));
create policy create_own_pending_documents on public.documents for insert to authenticated
with check (extraction_status = 'pending' and exists (
  select 1 from public.applications a
  where a.id = application_id and a.created_by = (select auth.uid())
));

create policy reviewer_read_audit on public.audit_log for select to authenticated
using ((select private.is_reviewer()));
create policy reviewer_append_audit on public.audit_log for insert to authenticated
with check ((select private.is_reviewer()) and actor_id = (select auth.uid()));

create function private.reject_audit_mutation() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'audit_log is append-only';
end;
$$;
create trigger preserve_audit_log before update or delete or truncate on public.audit_log
for each statement execute function private.reject_audit_mutation();

insert into storage.buckets (id, name, public) values ('documents', 'documents', false);

create policy mortgage_reviewer_objects on storage.objects for all to authenticated
using (bucket_id = 'documents' and (select private.is_reviewer()))
with check (bucket_id = 'documents' and (select private.is_reviewer()));

-- The documents SELECT policy already checks ownership through the application.
create policy mortgage_read_document_objects on storage.objects for select to authenticated
using (bucket_id = 'documents' and exists (
  select 1 from public.documents d where d.storage_path = storage.objects.name
));
create policy mortgage_upload_document_objects on storage.objects for insert to authenticated
with check (bucket_id = 'documents' and exists (
  select 1 from public.documents d where d.storage_path = storage.objects.name
));

commit;
