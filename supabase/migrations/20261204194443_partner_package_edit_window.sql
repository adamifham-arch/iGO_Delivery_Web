create or replace function igo_ledger_private.guard_partner_package_edit_window()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  if auth.uid() is null then
    return new;
  end if;

  if public.current_user_role() = 'partner'::public.app_role then
    if old.partner_id is distinct from public.current_partner_id()
      or new.partner_id is distinct from old.partner_id then
      raise exception 'Partners may edit only their own packages';
    end if;
    if old.status <> 'awaiting_collection'::public.package_status then
      raise exception 'Only pending packages may be edited';
    end if;
    if old.assigned_driver_id is not null or old.companion_driver_id is not null then
      raise exception 'A package cannot be edited after a driver is assigned';
    end if;
    if old.created_at < pg_catalog.now() - interval '10 minutes' then
      raise exception 'The 10-minute package edit window has expired';
    end if;
    if exists (
      select 1
      from public.invoice_items ii
      where ii.package_id = old.id
    ) then
      raise exception 'An invoiced package cannot be edited';
    end if;
  end if;

  return new;
end;
$function$;

revoke all on function igo_ledger_private.guard_partner_package_edit_window() from public, anon, authenticated;

drop trigger if exists packages_partner_edit_window on public.packages;
create trigger packages_partner_edit_window
before update on public.packages
for each row execute function igo_ledger_private.guard_partner_package_edit_window();