alter table public.conversation_members
add column if not exists last_cleared_at timestamptz;

drop policy if exists "Conversation members can delete messages for everyone" on public.messages;
drop policy if exists "Senders can delete their own messages for everyone" on public.messages;
create policy "Senders can delete their own messages for everyone" on public.messages
for delete to authenticated using (
  sender_id = (select auth.uid())
  and public.is_conversation_member(conversation_id)
);

grant select on public.conversation_members to authenticated;
grant update (last_read_at, last_cleared_at) on public.conversation_members to authenticated;
grant delete on public.messages to authenticated;