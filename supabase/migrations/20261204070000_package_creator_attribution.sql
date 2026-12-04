alter table public.packages
  add column if not exists registered_by text;

create or replace function public.set_package_registered_by()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  actor_name text;
begin
  if tg_op = 'INSERT' then
    select nullif(btrim(p.full_name), '')
      into actor_name
      from public.profiles as p
      where p.id = auth.uid();

    new.registered_by := coalesce(
      actor_name,
      case when auth.uid() is null then 'System' else 'Unknown user' end
    );
  end if;
  return new;
end;
$$;

drop trigger if exists packages_set_registered_by on public.packages;
create trigger packages_set_registered_by
before insert on public.packages
for each row execute function public.set_package_registered_by();