alter table public.packages
  add column if not exists public_tracking_token uuid not null default gen_random_uuid();

create unique index if not exists packages_public_tracking_token_uidx
  on public.packages (public_tracking_token);
