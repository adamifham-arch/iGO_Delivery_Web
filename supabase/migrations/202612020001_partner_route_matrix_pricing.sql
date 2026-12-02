alter table public.partners
  add column if not exists route_pricing_rates jsonb not null default '{}'::jsonb;

alter table public.packages
  add column if not exists route_from_area text;

alter table public.partners
  drop constraint if exists partners_delivery_pricing_mode_check;

alter table public.partners
  add constraint partners_delivery_pricing_mode_check
  check (delivery_pricing_mode = any (array['route'::text, 'agreed_flat'::text, 'package_size'::text, 'route_matrix'::text]));

create or replace function public.save_partner_route_matrix_rates(
  p_partner_id uuid,
  p_route_pricing_rates jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_required text[] := array['Malé', 'Hulhumalé Phase 1', 'Hulhumalé Phase 2', 'Boat'];
  v_from text;
  v_to text;
  v_rate numeric;
begin
  if not coalesce(public.is_igo_finance_admin(), false)
     and not coalesce(public.is_igo_superadmin(), false) then
    raise exception 'Only an authorized administrator can update partner route prices.';
  end if;

  if jsonb_typeof(p_route_pricing_rates) <> 'object' then
    raise exception 'Route prices must be an object.';
  end if;

  foreach v_from in array v_required loop
    if jsonb_typeof(p_route_pricing_rates -> v_from) <> 'object' then
      raise exception 'A complete route price table is required.';
    end if;
    foreach v_to in array v_required loop
      begin
        v_rate := (p_route_pricing_rates -> v_from ->> v_to)::numeric;
      exception when others then
        v_rate := null;
      end;
      if v_rate is null or v_rate <= 0 then
        raise exception 'Enter a positive price for every route.';
      end if;
    end loop;
  end loop;

  update public.partners
     set delivery_pricing_mode = 'route_matrix',
         route_pricing_rates = p_route_pricing_rates
   where id = p_partner_id;

  return found;
end;
$$;

revoke all on function public.save_partner_route_matrix_rates(uuid, jsonb) from public;
grant execute on function public.save_partner_route_matrix_rates(uuid, jsonb) to authenticated;
