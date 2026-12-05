CREATE OR REPLACE FUNCTION public.guard_igo_updates()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_role public.app_role;
  v_driver_id uuid;
  v_companion_id uuid;
  v_share numeric(5,2);
  v_primary_earnings numeric(12,2);
begin
  if auth.uid() is null then return new; end if;
  v_role := public.current_user_role();
  if tg_table_name = 'packages' then
    if new.status = 'delivered'::public.package_status and new.area = 'Boat'
      and (new.proof_of_delivery_path is null or not exists (
        select 1 from storage.objects o where o.bucket_id='igo-delivery-files' and o.name=new.proof_of_delivery_path
          and coalesce(o.metadata->>'mimetype','') like 'image/%'
      )) then
      raise exception 'Upload proof of delivery before marking this boat package delivered';
    end if;
  end if;
  if v_role = 'admin'::public.app_role then return new; end if;
  if tg_table_name = 'partners' then
    -- Package insert triggers may advance only this partner's tracking reference sequence.
    if v_role = 'partner'::public.app_role
      and pg_trigger_depth() > 1
      and new.tracking_reference_next > coalesce(old.tracking_reference_next, 1)
      and (to_jsonb(new) - array['tracking_reference_next']) is not distinct from
          (to_jsonb(old) - array['tracking_reference_next']) then
      return new;
    end if;
    if v_role is distinct from 'partner'::public.app_role or
      (to_jsonb(new) - array['name','contact_name','phone','email','page_url','address']) is distinct from
      (to_jsonb(old) - array['name','contact_name','phone','email','page_url','address']) then
      raise exception 'Only admins may change partner ownership, approval, or billing settings';
    end if;
    return new;
  elsif tg_table_name = 'drivers' then
    if v_role is distinct from 'driver'::public.app_role or
      (to_jsonb(new) - array['name','phone']) is distinct from
      (to_jsonb(old) - array['name','phone']) then
      raise exception 'Only admins may change driver ownership, approval, or active status';
    end if;
    return new;
  elsif tg_table_name = 'packages' then
    if v_role = 'partner'::public.app_role then
      if public.current_partner_id() is null or old.partner_id is distinct from public.current_partner_id()
        or old.status <> 'awaiting_collection'::public.package_status
        or (to_jsonb(new) - array['customer_name','customer_phone','address','area','item_description','delivery_fee','notes','boat_name','boat_location','departure_time','landmark','package_size','status','updated_at']) is distinct from
           (to_jsonb(old) - array['customer_name','customer_phone','address','area','item_description','delivery_fee','notes','boat_name','boat_location','departure_time','landmark','package_size','status','updated_at']) then
        raise exception 'Partners may edit only their own uncollected package details';
      end if;
      if new.status is distinct from old.status and (
        new.status <> 'cancelled'::public.package_status
        or old.status <> 'awaiting_collection'::public.package_status
        or old.assigned_driver_id is not null or old.companion_driver_id is not null
        or (to_jsonb(new) - array['status','updated_at']) is distinct from (to_jsonb(old) - array['status','updated_at'])
        or exists (select 1 from public.invoice_items ii where ii.package_id = old.id)
      ) then raise exception 'Only pending, unassigned, uninvoiced packages may be cancelled'; end if;
      return new;
    elsif v_role = 'driver'::public.app_role then
      v_driver_id := public.current_driver_id();
      if v_driver_id is null or
        (to_jsonb(new) - array['assigned_driver_id','status','picked_up_at','delivered_at','updated_at','proof_of_delivery_path','failed_attempt_reason','failed_attempt_at','warehouse_received_at','companion_driver_id','primary_driver_earnings','companion_driver_earnings']) is distinct from
        (to_jsonb(old) - array['assigned_driver_id','status','picked_up_at','delivered_at','updated_at','proof_of_delivery_path','failed_attempt_reason','failed_attempt_at','warehouse_received_at','companion_driver_id','primary_driver_earnings','companion_driver_earnings']) then
        raise exception 'Drivers may change only assignment and delivery status fields';
      end if;
      if old.assigned_driver_id is null then
        if old.status <> 'awaiting_collection'::public.package_status or new.assigned_driver_id is distinct from v_driver_id
          or new.status <> 'awaiting_collection'::public.package_status or new.picked_up_at is not null or new.delivered_at is not null
          or new.proof_of_delivery_path is distinct from old.proof_of_delivery_path
          or new.primary_driver_earnings is distinct from old.primary_driver_earnings
          or new.companion_driver_earnings is distinct from old.companion_driver_earnings then
          raise exception 'A driver may claim only an unassigned package awaiting collection';
        end if;
        select s.companion_driver_id into v_companion_id
        from public.driver_settings s where s.user_id = auth.uid();
        if new.companion_driver_id is distinct from v_companion_id or v_companion_id = v_driver_id
          or (v_companion_id is not null and not exists (
            select 1 from public.drivers d where d.id = v_companion_id and d.active is true and d.approval_status = 'approved'
          )) then raise exception 'Choose another active, approved rider'; end if;
      elsif old.assigned_driver_id = v_driver_id or old.companion_driver_id = v_driver_id then
        if new.assigned_driver_id is distinct from old.assigned_driver_id
          or new.companion_driver_id is distinct from old.companion_driver_id then
          raise exception 'Drivers cannot change the riders assigned to this delivery';
        end if;
        if old.status = 'awaiting_collection'::public.package_status then
          if new.status not in ('awaiting_collection'::public.package_status,'picked_up'::public.package_status)
            or new.proof_of_delivery_path is distinct from old.proof_of_delivery_path
            or new.primary_driver_earnings is distinct from old.primary_driver_earnings
            or new.companion_driver_earnings is distinct from old.companion_driver_earnings then raise exception 'Invalid package status transition'; end if;
          if new.status = 'picked_up'::public.package_status then new.picked_up_at := pg_catalog.now(); new.delivered_at := null;
          else new.picked_up_at := old.picked_up_at; new.delivered_at := old.delivered_at; end if;
        elsif old.status = 'picked_up'::public.package_status then
          if new.status = 'delivered'::public.package_status then
            if new.area = 'Boat' and (new.proof_of_delivery_path is null or not exists (
              select 1 from storage.objects o where o.bucket_id = 'igo-delivery-files' and o.name = new.proof_of_delivery_path
                and coalesce(o.metadata->>'mimetype','') like 'image/%'
            )) then raise exception 'Upload proof of delivery before marking this boat package delivered'; end if;
            if new.failed_attempt_reason is distinct from old.failed_attempt_reason or new.warehouse_received_at is distinct from old.warehouse_received_at then raise exception 'Invalid delivery update'; end if;
            select s.share_percent into v_share
            from public.drivers d left join public.driver_settings s on s.user_id = d.user_id
            where d.id = old.assigned_driver_id;
            v_companion_id := old.companion_driver_id;
            v_share := coalesce(v_share, 0);
            v_primary_earnings := round(new.delivery_fee * v_share / case when v_companion_id is null then 100 else 200 end, 2);
            new.primary_driver_earnings := v_primary_earnings;
            new.companion_driver_earnings := case when v_companion_id is null then 0 else v_primary_earnings end;
            new.picked_up_at := old.picked_up_at; new.delivered_at := pg_catalog.now();
          elsif new.status = 'failed_attempt'::public.package_status then
            if new.primary_driver_earnings is distinct from old.primary_driver_earnings
              or new.companion_driver_earnings is distinct from old.companion_driver_earnings then raise exception 'Invalid delivery update'; end if;
            if coalesce(pg_catalog.btrim(new.failed_attempt_reason),'') = '' then raise exception 'Record why delivery failed'; end if;
            new.picked_up_at := old.picked_up_at; new.delivered_at := null; new.failed_attempt_at := pg_catalog.now();
          else raise exception 'Invalid package status transition'; end if;
        elsif old.status = 'failed_attempt'::public.package_status then
          if new.status <> 'at_godown'::public.package_status
            or coalesce(pg_catalog.btrim(old.failed_attempt_reason),'') = ''
            or new.failed_attempt_reason is distinct from old.failed_attempt_reason
            or new.proof_of_delivery_path is distinct from old.proof_of_delivery_path
            or new.primary_driver_earnings is distinct from old.primary_driver_earnings
            or new.companion_driver_earnings is distinct from old.companion_driver_earnings then raise exception 'Return the failed package to the warehouse'; end if;
          new.picked_up_at := old.picked_up_at; new.delivered_at := null; new.failed_attempt_at := old.failed_attempt_at; new.warehouse_received_at := pg_catalog.now();
        else raise exception 'Delivered or returned packages cannot be changed by drivers'; end if;
      else raise exception 'Drivers may claim unassigned packages or update their own assigned deliveries'; end if;
      return new;
    end if;
    raise exception 'This account cannot update packages';
  end if;
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION igo_ledger_private.guard_partner_package_edit_window()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
    if new.status is distinct from 'cancelled'::public.package_status
      and old.created_at < pg_catalog.now() - interval '24 hours' then
      raise exception 'The 24-hour package edit window has expired';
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
$function$
;
drop policy if exists "Partners and admins update awaiting packages" on public.packages;
create policy "Partners and admins update awaiting packages" on public.packages for update to authenticated
using ((partner_id = public.current_partner_id() and status = 'awaiting_collection'::public.package_status) or public.current_user_role() = 'admin'::public.app_role)
with check ((partner_id = public.current_partner_id() and status in ('awaiting_collection'::public.package_status, 'cancelled'::public.package_status)) or public.current_user_role() = 'admin'::public.app_role);
