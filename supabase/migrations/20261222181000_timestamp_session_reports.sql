alter table public.sunny_chat_reports
  add column generated_at timestamptz not null default now();

create or replace function public.sunny_sync_anonymous(
  p_initial_uid uuid, p_credential_hash text, p_sessions jsonb, p_reports jsonb
) returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  actual_hash text;
  session_item jsonb;
  message_item jsonb;
begin
  if p_credential_hash !~ '^[0-9a-f]{64}$'
     or jsonb_typeof(p_sessions) <> 'array' or jsonb_typeof(p_reports) <> 'array' then
    raise exception 'Invalid synchronization data';
  end if;
  insert into public.sunny_anonymous_users (initial_uid, credential_hash)
    values (p_initial_uid, p_credential_hash) on conflict do nothing;
  select credential_hash into actual_hash from public.sunny_anonymous_users
    where initial_uid = p_initial_uid for update;
  if actual_hash <> p_credential_hash then
    return false;
  end if;

  delete from public.sunny_chat_messages where initial_uid = p_initial_uid;
  delete from public.sunny_sessions where initial_uid = p_initial_uid;
  for session_item in select value from jsonb_array_elements(p_sessions) loop
    insert into public.sunny_sessions (initial_uid, path)
      values (p_initial_uid, session_item->>'path');
    for message_item in select value from jsonb_array_elements(session_item->'messages') loop
      insert into public.sunny_chat_messages (initial_uid, session_path, message_id, message)
        values (p_initial_uid, session_item->>'path', (message_item->>'id')::bigint, message_item);
    end loop;
  end loop;
  if coalesce(
    (select jsonb_agg(report order by ordinal)
      from public.sunny_chat_reports where initial_uid = p_initial_uid),
    '[]'::jsonb
  ) is distinct from p_reports then
    delete from public.sunny_chat_reports where initial_uid = p_initial_uid;
    insert into public.sunny_chat_reports (initial_uid, ordinal, generated_at, report)
      select p_initial_uid, ordinality,
        coalesce(nullif(value->>'generatedAt', '')::timestamptz, now()), value
      from jsonb_array_elements(p_reports) with ordinality;
  end if;
  update public.sunny_anonymous_users set updated_at = now() where initial_uid = p_initial_uid;
  return true;
end;
$$;
