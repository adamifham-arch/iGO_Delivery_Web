-- Support joint rider deliveries while preserving an auditable allowance
-- snapshot on each completed package.
alter table public.packages
  add column if not exists companion_driver_id uuid references public.drivers(id),
  add column if not exists primary_driver_earnings numeric(12,2),
  add column if not exists companion_driver_earnings numeric(12,2);

alter table public.driver_settings
  add column if not exists companion_driver_id uuid references public.drivers(id);

create index if not exists packages_companion_status_idx
  on public.packages(companion_driver_id, status, created_at desc)
  where companion_driver_id is not null;

-- Drivers may select only another active, approved rider as their saved partner.
create or replace function public.guard_driver_settings()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  if public.current_user_role() is distinct from 'admin'::public.app_role then
    if new.online and public.current_driver_id() is null then
      raise exception 'Only approved drivers can appear online';
    end if;
    if tg_op = 'INSERT' and new.share_percent <> 0 then
      raise exception 'Only admins may set the driver share percentage';
    elsif tg_op = 'UPDATE' and new.share_percent is distinct from old.share_percent then
      raise exception 'Only admins may change the driver share percentage';
    end if;
    if new.companion_driver_id is not null and (
      new.companion_driver_id = public.current_driver_id()
      or not exists (
        select 1 from public.drivers d
        where d.id = new.companion_driver_id and d.active is true
          and d.approval_status = 'approved'
      )
    ) then
      raise exception 'Choose another active, approved rider';
    end if;
  end if;
  if tg_op = 'UPDATE' and new.user_id is distinct from old.user_id then
    raise exception 'Driver settings ownership cannot be changed';
  end if;
  return new;
end;
$function$;

-- Drivers need a roster for the self-service companion picker.
drop policy if exists "Drivers read active approved rider roster" on public.drivers;
create policy "Drivers read active approved rider roster" on public.drivers
  for select to authenticated
  using (
    active is true and approval_status = 'approved'
    and public.current_driver_id() is not null
  );

-- Companions can see the completed package and its delivery evidence/history.
drop policy if exists "Drivers read their joint deliveries" on public.packages;
create policy "Drivers read their joint deliveries" on public.packages
  for select to authenticated
  using (companion_driver_id = public.current_driver_id());

drop policy if exists "Users read related package status history" on public.package_status_events;
create policy "Users read related package status history" on public.package_status_events
  for select to authenticated
  using (
    public.current_user_role() = 'admin'::public.app_role
    or exists (
      select 1 from public.packages p
      where p.id = package_status_events.package_id
        and (p.partner_id = public.current_partner_id()
          or p.assigned_driver_id = public.current_driver_id()
          or p.companion_driver_id = public.current_driver_id()
          or (p.assigned_driver_id is null and public.current_driver_id() is not null))
    )
  );

drop policy if exists "Users read own iGO files and admins read all" on storage.objects;
create policy "Users read own iGO files and admins read all" on storage.objects
  for select to authenticated using (
    bucket_id = 'igo-delivery-files' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.current_user_role() = 'admin'::public.app_role
      or exists (
        select 1 from public.packages p where p.proof_of_delivery_path = name
          and (p.partner_id = public.current_partner_id()
            or p.assigned_driver_id = public.current_driver_id()
            or p.companion_driver_id = public.current_driver_id())
      )
      or exists (
        select 1 from public.payments pay where pay.receipt_path = name and pay.partner_id = public.current_partner_id()
      )
    )
  );

-- Freeze the rider and allowance split when the primary rider completes delivery.
create or replace function public.guard_igo_updates()
returns trigger language plpgsql security definer set search_path = '' as $function$
declare
  v_role public.app_role;
  v_driver_id uuid;
  v_companion_id uuid;
  v_share numeric(5,2);
  v_primary_earnings numeric(12,2);
begin
  if auth.uid() is null then return new; end if;
  v_role := public.current_user_role();
  if tg_table_name = 'packages' and new.status = 'delivered'::public.package_status and new.area = 'Boat'
    and (new.proof_of_delivery_path is null or not exists (
      select 1 from storage.objects o where o.bucket_id='igo-delivery-files' and o.name=new.proof_of_delivery_path
        and coalesce(o.metadata->>'mimetype','') like 'image/%'
    )) then
    raise exception 'Upload proof of delivery before marking this boat package delivered';
  end if;
  if v_role = 'admin'::public.app_role then return new; end if;
  if tg_table_name = 'partners' then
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
        or (to_jsonb(new) - array['customer_name','customer_phone','address','area','item_description','delivery_fee','notes','boat_name','boat_location','departure_time','landmark','updated_at']) is distinct from
           (to_jsonb(old) - array['customer_name','customer_phone','address','area','item_description','delivery_fee','notes','boat_name','boat_location','departure_time','landmark','updated_at']) then
        raise exception 'Partners may edit only their own uncollected package details';
      end if;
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
$function$;

-- Let either recorded rider update the delivery while preserving one package row.
drop policy if exists "Approved drivers update claimable packages" on public.packages;
create policy "Approved drivers update claimable packages" on public.packages
  for update to authenticated
  using (
    public.current_driver_id() is not null and (
      (status = 'awaiting_collection'::public.package_status and assigned_driver_id is null)
      or ((assigned_driver_id = public.current_driver_id() or companion_driver_id = public.current_driver_id()) and status in ('awaiting_collection'::public.package_status,'picked_up'::public.package_status,'failed_attempt'::public.package_status))
    )
  )
  with check (
    public.current_driver_id() is not null
    and (assigned_driver_id = public.current_driver_id() or companion_driver_id = public.current_driver_id())
    and status in ('awaiting_collection'::public.package_status,'picked_up'::public.package_status,'delivered'::public.package_status,'failed_attempt'::public.package_status,'at_godown'::public.package_status)
  );

-- Validate withdrawal amounts against the saved per-package split.
create or replace function public.guard_driver_withdrawal_request()
returns trigger language plpgsql security definer set search_path = '' as $function$
declare
  v_driver_id uuid;
  v_bank jsonb;
  v_earned numeric(12,2);
  v_reserved numeric(12,2);
begin
  v_driver_id := public.current_driver_id();
  if auth.uid() is null or v_driver_id is null or new.requested_by is distinct from auth.uid() or new.driver_id is distinct from v_driver_id then
    raise exception 'Only an approved driver may request their own withdrawal';
  end if;
  select pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
      'bankName',s.bank_name,'accountHolder',s.account_holder,'accountNumber',s.account_number,'branch',s.branch
    )) into v_bank
  from public.driver_settings s where s.user_id = auth.uid() for update;
  if v_bank is null or not (v_bank ? 'bankName' and v_bank ? 'accountHolder' and v_bank ? 'accountNumber') then
    raise exception 'Save complete bank details before requesting a withdrawal';
  end if;
  if new.bank_details_snapshot is distinct from v_bank then
    raise exception 'Withdrawal bank details must match the saved driver account';
  end if;
  select coalesce(sum(case
    when p.assigned_driver_id = v_driver_id then coalesce(p.primary_driver_earnings, p.delivery_fee * s.share_percent / 100)
    else coalesce(p.companion_driver_earnings, 0)
  end),0) into v_earned
  from public.packages p
  join public.drivers d on d.id = v_driver_id
  left join public.driver_settings s on s.user_id = d.user_id
  where (p.assigned_driver_id = v_driver_id or p.companion_driver_id = v_driver_id)
    and p.status = 'delivered'::public.package_status;
  select coalesce(sum(w.amount),0) into v_reserved
  from public.driver_withdrawal_requests w where w.driver_id = v_driver_id and w.status in ('pending','approved','paid');
  if new.amount <= 0 or new.amount > greatest(0,v_earned-v_reserved) then
    raise exception 'Withdrawal amount exceeds available driver earnings';
  end if;
  new.request_date := (pg_catalog.now() at time zone 'Indian/Maldives')::date;
  new.status := 'pending';
  new.requested_at := pg_catalog.now();
  new.reviewed_by := null;
  new.reviewed_at := null;
  return new;
end;
$function$;
