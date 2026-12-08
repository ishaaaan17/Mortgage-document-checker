begin;

-- Applicants can read their own top-bar identity without gaining table access.
create function public.current_profile()
returns table (full_name text, role text)
language sql stable security definer set search_path = '' as $$
  select p.full_name, p.role from public.profiles p where p.id = (select auth.uid());
$$;
revoke all on function public.current_profile() from public, anon;
grant execute on function public.current_profile() to authenticated;

commit;
