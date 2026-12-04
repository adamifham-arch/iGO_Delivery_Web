-- Admin assignment uses the same per-package pairing and allowance as rider acceptance.
-- Keep the driver and staff update guards unchanged.
create function public.apply_admin_joint_rider_assignment()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_assignment_changed boolean;
  v_share numeric;
begin
  if (new.companion_driver_id is null and old.companion_driver_id is null)
    or public.current_user_role() is distinct from 'admin'::public.app_role then
    return new;
  end if;

  v_assignment_changed := new.assigned_driver_id is distinct from old.assigned_driver_id
    or new.companion_driver_id is distinct from old.companion_driver_id;

  if v_assignment_changed then
    if old.status::text in ('delivered', 'paid', 'cancelled') then
      raise exception 'Rider assignments cannot be changed after a joint delivery is closed';
    end if;
    if new.companion_driver_id is not null then
      if new.assigned_driver_id is null or new.assigned_driver_id = new.companion_driver_id then
        raise exception 'Choose two different riders for a joint delivery';
      end if;
      if (select count(*) from public.drivers d
          where d.id in (new.assigned_driver_id, new.companion_driver_id)
            and d.active is true and d.approval_status = 'approved') <> 2 then
        raise exception 'Choose two active, approved riders for a joint delivery';
      end if;
    end if;
  end if;

  if new.companion_driver_id is not null
    and new.status = 'delivered'::public.package_status
    and old.status is distinct from new.status then
    select coalesce(s.share_percent, 0) into v_share
    from public.drivers d left join public.driver_settings s on s.user_id = d.user_id
    where d.id = new.assigned_driver_id;
    new.primary_driver_earnings := pg_catalog.round(new.delivery_fee * coalesce(v_share, 0) / 200, 2);
    new.companion_driver_earnings := new.primary_driver_earnings;
  end if;
  return new;
end;
$function$;

revoke execute on function public.apply_admin_joint_rider_assignment() from public, anon, authenticated;
create trigger packages_apply_admin_joint_rider_assignment
before update of assigned_driver_id, companion_driver_id, status on public.packages
for each row execute function public.apply_admin_joint_rider_assignment();
