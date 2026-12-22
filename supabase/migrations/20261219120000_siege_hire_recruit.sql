create or replace function public.siege_hire_recruit()
returns integer language sql security definer set search_path = ''
as $$
  update public.siege_camps set stones = stones - 1, updated_at = now()
  where user_id = auth.uid() and stones >= 1
  returning stones::integer;
$$;
revoke all on function public.siege_hire_recruit() from public, anon;
grant execute on function public.siege_hire_recruit() to authenticated;
