create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[a-z0-9_.]{3,30}$'),
  full_name text not null,
  role text not null default 'user' check (role in ('user', 'admin')),
  village text not null default 'Chinnalapatti',
  ward text,
  avatar_path text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index profiles_username_lower_idx on public.profiles (lower(username));

create function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username, full_name, village, ward)
  values (
    new.id,
    lower(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1))),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce(nullif(new.raw_user_meta_data ->> 'village', ''), 'Chinnalapatti'),
    nullif(new.raw_user_meta_data ->> 'ward', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.create_profile_for_new_user();

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  village text not null default 'Chinnalapatti',
  title text not null,
  content text not null,
  category text not null check (category in ('announcement', 'news', 'issues', 'festivals')),
  post_type text not null default 'regular' check (post_type in ('regular', 'poll', 'important')),
  location text not null default '',
  latitude double precision,
  longitude double precision,
  issue_status text check (issue_status in ('open', 'in-progress', 'resolved')),
  event_date text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index posts_village_created_idx on public.posts (village, created_at desc);

create table public.post_images (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  storage_path text not null,
  created_at timestamptz not null default now()
);

create table public.post_likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  content text not null check (length(trim(content)) > 0),
  created_at timestamptz not null default now()
);

create table public.poll_options (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  text text not null check (length(trim(text)) > 0),
  created_at timestamptz not null default now(),
  unique (id, post_id)
);

create table public.poll_votes (
  post_id uuid not null,
  option_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id),
  foreign key (option_id, post_id) references public.poll_options (id, post_id) on delete cascade
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);

create function public.is_conversation_member(target_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.conversation_members
    where conversation_id = target_conversation_id
      and user_id = (select auth.uid())
  );
$$;

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  content text not null check (length(trim(content)) > 0),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index messages_conversation_created_idx on public.messages (conversation_id, created_at);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  type text not null,
  title text not null,
  message text not null,
  post_id uuid references public.posts (id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create function public.start_direct_conversation(peer_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  matched_conversation_id uuid;
begin
  if current_user_id is null or peer_user_id is null or peer_user_id = current_user_id then
    raise exception 'A different authenticated user is required';
  end if;

  select mine.conversation_id into matched_conversation_id
  from public.conversation_members mine
  join public.conversation_members peer
    on peer.conversation_id = mine.conversation_id
   and peer.user_id = peer_user_id
  where mine.user_id = current_user_id
    and (select count(*) from public.conversation_members all_members
         where all_members.conversation_id = mine.conversation_id) = 2
  limit 1;

  if matched_conversation_id is not null then
    return matched_conversation_id;
  end if;

  insert into public.conversations default values returning id into matched_conversation_id;
  insert into public.conversation_members (conversation_id, user_id)
  values (matched_conversation_id, current_user_id), (matched_conversation_id, peer_user_id);
  return matched_conversation_id;
end;
$$;

grant execute on function public.start_direct_conversation(uuid) to authenticated;

create function public.notify_post_author()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_author_id uuid;
  related_title text;
begin
  select author_id, title into target_author_id, related_title
  from public.posts where id = new.post_id;
  if target_author_id is not null and target_author_id <> new.author_id then
    insert into public.notifications (recipient_id, actor_id, type, title, message, post_id)
    values (target_author_id, new.author_id, 'comment', 'New comment on your post',
            related_title, new.post_id);
  end if;
  return new;
end;
$$;

create trigger notify_author_of_comment
after insert on public.comments
for each row execute procedure public.notify_post_author();

create function public.notify_post_like()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_author_id uuid;
  related_title text;
begin
  select author_id, title into target_author_id, related_title
  from public.posts where id = new.post_id;
  if target_author_id is not null and target_author_id <> new.user_id then
    insert into public.notifications (recipient_id, actor_id, type, title, message, post_id)
    values (target_author_id, new.user_id, 'like', 'Someone liked your post', related_title, new.post_id);
  end if;
  return new;
end;
$$;

create trigger notify_author_of_like
after insert on public.post_likes
for each row execute procedure public.notify_post_like();

create function public.notify_poll_author()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_author_id uuid;
  related_title text;
begin
  select posts.author_id, posts.title into target_author_id, related_title
  from public.posts
  where posts.id = new.post_id;
  if target_author_id is not null and target_author_id <> new.user_id then
    insert into public.notifications (recipient_id, actor_id, type, title, message, post_id)
    values (target_author_id, new.user_id, 'poll', 'A villager voted on your poll', related_title, new.post_id);
  end if;
  return new;
end;
$$;

create trigger notify_author_of_poll_vote
after insert or update on public.poll_votes
for each row execute procedure public.notify_poll_author();

create function public.notify_message_recipient()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (recipient_id, actor_id, type, title, message)
  select user_id, new.sender_id, 'message', 'New message', left(new.content, 180)
  from public.conversation_members
  where conversation_id = new.conversation_id and user_id <> new.sender_id;
  return new;
end;
$$;

create trigger notify_conversation_members_of_message
after insert on public.messages
for each row execute procedure public.notify_message_recipient();

create function public.notify_village_announcement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.category in ('announcement', 'news') then
    insert into public.notifications (recipient_id, actor_id, type, title, message, post_id)
    select id, new.author_id, new.category, new.title, left(new.content, 180), new.id
    from public.profiles
    where village = new.village and id <> new.author_id;
  end if;
  return new;
end;
$$;

create trigger notify_village_of_announcement
after insert on public.posts
for each row execute procedure public.notify_village_announcement();

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.post_images enable row level security;
alter table public.post_likes enable row level security;
alter table public.comments enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;

create policy "Authenticated users can read profiles" on public.profiles
for select to authenticated using (true);
revoke update on public.profiles from authenticated;
grant update (username, full_name, village, ward, avatar_path, phone, updated_at)
on public.profiles to authenticated;
create policy "Users can update their own profile" on public.profiles
for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Authenticated users can read village posts" on public.posts
for select to authenticated using (true);
create policy "Users can create permitted posts" on public.posts
for insert to authenticated with check (
  author_id = (select auth.uid())
  and (
    category not in ('announcement', 'news')
    or exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin')
  )
);
create policy "Authors and admins can update posts" on public.posts
for update to authenticated using (
  author_id = (select auth.uid())
  or exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin')
) with check (
  (
    author_id = (select auth.uid())
    and category not in ('announcement', 'news')
  )
  or exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin')
);
create policy "Authors and admins can delete posts" on public.posts
for delete to authenticated using (
  author_id = (select auth.uid())
  or exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin')
);

create policy "Authenticated users can read post images" on public.post_images
for select to authenticated using (true);
create policy "Post authors can add images" on public.post_images
for insert to authenticated with check (
  exists (select 1 from public.posts where id = post_id and author_id = (select auth.uid()))
);
create policy "Post authors or admins can remove images" on public.post_images
for delete to authenticated using (
  exists (
    select 1 from public.posts
    where id = post_id and (
      author_id = (select auth.uid())
      or exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin')
    )
  )
);

create policy "Authenticated users can read likes" on public.post_likes
for select to authenticated using (true);
create policy "Users can like as themselves" on public.post_likes
for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users can remove their own likes" on public.post_likes
for delete to authenticated using (user_id = (select auth.uid()));

create policy "Authenticated users can read comments" on public.comments
for select to authenticated using (true);
create policy "Users can comment as themselves" on public.comments
for insert to authenticated with check (author_id = (select auth.uid()));
create policy "Authors and admins can delete comments" on public.comments
for delete to authenticated using (
  author_id = (select auth.uid())
  or exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin')
);

create policy "Authenticated users can read poll options" on public.poll_options
for select to authenticated using (true);
create policy "Post authors can manage poll options" on public.poll_options
for all to authenticated using (
  exists (select 1 from public.posts where id = post_id and author_id = (select auth.uid()))
) with check (
  exists (select 1 from public.posts where id = post_id and author_id = (select auth.uid()))
);
create policy "Authenticated users can read poll votes" on public.poll_votes
for select to authenticated using (true);
create policy "Users can vote as themselves" on public.poll_votes
for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users can change their own vote" on public.poll_votes
for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Users can remove their own vote" on public.poll_votes
for delete to authenticated using (user_id = (select auth.uid()));

create policy "Members can read conversations" on public.conversations
for select to authenticated using (public.is_conversation_member(id));
create policy "Authenticated users can create conversations" on public.conversations
for insert to authenticated with check (true);
create policy "Members can read membership" on public.conversation_members
for select to authenticated using (public.is_conversation_member(conversation_id));
create policy "Users can add themselves to a conversation" on public.conversation_members
for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Members can update their read marker" on public.conversation_members
for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Conversation members can read messages" on public.messages
for select to authenticated using (public.is_conversation_member(conversation_id));
create policy "Members can send messages as themselves" on public.messages
for insert to authenticated with check (
  sender_id = (select auth.uid()) and public.is_conversation_member(conversation_id)
);
create policy "Senders can update their messages" on public.messages
for update to authenticated using (sender_id = (select auth.uid()))
with check (sender_id = (select auth.uid()));

create policy "Users can read their notifications" on public.notifications
for select to authenticated using (recipient_id = (select auth.uid()));
create policy "Users can mark their notifications read" on public.notifications
for update to authenticated using (recipient_id = (select auth.uid()))
with check (recipient_id = (select auth.uid()));
create policy "Users can delete their notifications" on public.notifications
for delete to authenticated using (recipient_id = (select auth.uid()));

grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.posts to authenticated;
grant select, insert, delete on public.post_images to authenticated;
grant select, insert, delete on public.post_likes to authenticated;
grant select, insert, delete on public.comments to authenticated;
grant select, insert, update, delete on public.poll_options to authenticated;
grant select, insert, update, delete on public.poll_votes to authenticated;
grant select on public.conversations, public.conversation_members to authenticated;
grant update (last_read_at) on public.conversation_members to authenticated;
grant select, insert on public.messages to authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
revoke insert, update, delete on public.conversations, public.conversation_members from authenticated;
revoke update, delete on public.messages from authenticated;

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true), ('post-images', 'post-images', true)
on conflict (id) do nothing;

create policy "Public avatar access" on storage.objects
for select to public using (bucket_id = 'avatars');
create policy "Users upload their own avatars" on storage.objects
for insert to authenticated with check (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "Users update their own avatars" on storage.objects
for update to authenticated using (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
) with check (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "Users delete their own avatars" on storage.objects
for delete to authenticated using (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "Public post image access" on storage.objects
for select to public using (bucket_id = 'post-images');
create policy "Users upload post images to their folder" on storage.objects
for insert to authenticated with check (
  bucket_id = 'post-images' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "Users delete post images from their folder" on storage.objects
for delete to authenticated using (
  bucket_id = 'post-images' and (storage.foldername(name))[1] = (select auth.uid())::text
);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'posts'
  ) then
    alter publication supabase_realtime add table public.posts;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'post_likes'
  ) then
    alter publication supabase_realtime add table public.post_likes;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'comments'
  ) then
    alter publication supabase_realtime add table public.comments;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'poll_votes'
  ) then
    alter publication supabase_realtime add table public.poll_votes;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end;
$$;