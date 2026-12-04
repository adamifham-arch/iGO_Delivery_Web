create or replace function public.notify_drivers_new_package()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.notifications(user_id, title, message)
  select d.user_id,
    'New delivery available',
    'Package ' || new.package_number::text || ' is ready for collection.'
  from public.drivers d
  where d.active is true
    and d.approval_status = 'approved'::public.partner_approval
    and d.user_id is not null;
  return new;
end;
$function$;
