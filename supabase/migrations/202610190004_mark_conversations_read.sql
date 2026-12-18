create or replace function public.mark_conversations_read(target_conversation_id uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  updated_count integer;
  current_user_id uuid := (select auth.uid());
begin
  if current_user_id is null then
    raise exception 'Authentication is required';
  end if;

  update public.conversation_members
  set last_read_at = now()
  where user_id = current_user_id
    and (target_conversation_id is null or conversation_id = target_conversation_id);

  get diagnostics updated_count = row_count;
  return updated_count;
end;
$$;

revoke all on function public.mark_conversations_read(uuid) from public;
grant execute on function public.mark_conversations_read(uuid) to authenticated;