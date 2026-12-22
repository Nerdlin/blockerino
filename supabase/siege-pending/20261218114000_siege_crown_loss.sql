-- One settlement per loss, even when the reply is lost and the client retries.
create table if not exists public.siege_crown_losses (
  owner uuid not null references auth.users(id) on delete cascade,
  event_id text not null check (length(event_id) between 1 and 80),
  primary key (owner, event_id)
);
alter table public.siege_crown_losses enable row level security;
revoke all on public.siege_crown_losses from public, anon, authenticated;

create or replace function public.siege_lose_crown(p_owner uuid, p_event text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_owner then return false; end if;
  insert into public.siege_crown_losses(owner, event_id) values (p_owner, p_event)
    on conflict do nothing;
  if not found then return true; end if;
  -- Lock in the same order as camp_buy_stones. Never change cosmetics or daily limits.
  update public.profiles set coins = 0, updated_at = now() where auth_user_id = p_owner;
  update public.siege_camps set stones = 0, earned = 0, wall = 0, tower = 0, fire = 0,
    flag = 0, imported = true, updated_at = now() where user_id = p_owner;
  return true;
end;
$$;
revoke all on function public.siege_lose_crown(uuid, text) from public, anon;
grant execute on function public.siege_lose_crown(uuid, text) to authenticated;
