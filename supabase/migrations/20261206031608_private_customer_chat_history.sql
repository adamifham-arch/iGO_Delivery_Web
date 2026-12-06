-- Customer chat history: the signed-in owner of the approved partner workspace only.
create table public.igo_customer_chats (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  partner_id uuid not null references public.partners(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  messages jsonb not null check (case when jsonb_typeof(messages) = 'array'
    then jsonb_array_length(messages) between 2 and 200 and octet_length(messages::text) <= 750000 else false end),
  updated_at timestamptz not null default now()
);
create index igo_customer_chats_owner_updated_idx
  on public.igo_customer_chats (owner_id, partner_id, updated_at desc, id desc);
create index igo_customer_chats_partner_idx on public.igo_customer_chats (partner_id);

alter table public.igo_customer_chats enable row level security;
alter table public.igo_customer_chats force row level security;
revoke all on public.igo_customer_chats from public, anon, authenticated;
grant select, delete on public.igo_customer_chats to authenticated;
grant insert (owner_id, partner_id, title, messages) on public.igo_customer_chats to authenticated;
grant update (messages, updated_at) on public.igo_customer_chats to authenticated;
create policy igo_customer_chats_owner on public.igo_customer_chats
  for all to authenticated
  using (owner_id = (select auth.uid()) and partner_id = (select public.current_partner_id()))
  with check (owner_id = (select auth.uid()) and partner_id = (select public.current_partner_id()));

-- An atomic append preserves messages if the same chat is open on multiple devices.
-- The expected identity prevents a reply from being saved to a newly signed-in account.
create function public.append_igo_customer_chat_turn(
  p_owner uuid, p_partner uuid, p_chat uuid, p_question text, p_reply text
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_id uuid;
  v_turn jsonb;
begin
  if p_owner is null or p_partner is null
     or auth.uid() is distinct from p_owner
     or public.current_partner_id() is distinct from p_partner then
    raise exception 'Chat workspace changed' using errcode = '42501';
  end if;
  if p_question is null or char_length(btrim(p_question)) not between 1 and 1200
     or p_reply is null or char_length(btrim(p_reply)) not between 1 and 1200 then
    raise exception 'Invalid chat text';
  end if;
  v_turn := jsonb_build_array(
    jsonb_build_object('role', 'user', 'content', btrim(p_question)),
    jsonb_build_object('role', 'assistant', 'content', btrim(p_reply))
  );
  if p_chat is null then
    insert into public.igo_customer_chats (owner_id, partner_id, title, messages)
    values (p_owner, p_partner, left(btrim(regexp_replace(p_question, '[[:space:]]+', ' ', 'g')), 80), v_turn)
    returning id into v_id;
  else
    update public.igo_customer_chats
    set messages = messages || v_turn, updated_at = clock_timestamp()
    where id = p_chat and owner_id = p_owner and partner_id = p_partner
      and jsonb_array_length(messages) <= 198
    returning id into v_id;
    if v_id is null then raise exception 'Chat not available for appending'; end if;
  end if;
  return v_id;
end;
$$;
revoke all on function public.append_igo_customer_chat_turn(uuid, uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.append_igo_customer_chat_turn(uuid, uuid, uuid, text, text) to authenticated;
