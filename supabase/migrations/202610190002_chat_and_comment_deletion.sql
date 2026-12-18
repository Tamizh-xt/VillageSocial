alter table public.conversation_members
add column if not exists last_cleared_at timestamptz;

drop policy if exists "Authors and admins can delete comments" on public.comments;
create policy "Authors and admins can delete comments" on public.comments
for delete to authenticated using (
  author_id = (select auth.uid())
  or exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  )
);

drop policy if exists "Senders can update their messages" on public.messages;
create policy "Conversation members can delete messages for everyone" on public.messages
for delete to authenticated using (public.is_conversation_member(conversation_id));

grant select on public.conversation_members to authenticated;
grant update (last_read_at, last_cleared_at) on public.conversation_members to authenticated;
grant delete on public.messages to authenticated;