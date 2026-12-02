alter table public.packages
  add column if not exists public_tracking_token uuid;

update public.packages
set public_tracking_token = gen_random_uuid()
where public_tracking_token is null;

alter table public.packages
  alter column public_tracking_token set default gen_random_uuid(),
  alter column public_tracking_token set not null;

create unique index if not exists packages_public_tracking_token_uidx
  on public.packages (public_tracking_token);
