import React, { createContext, useContext, useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { Platform, BackHandler } from 'react-native';
import { File as ExpoFile } from 'expo-file-system';
import {
  VillagePost,
  PostCategory,
  FilterCategory,
  NavigationTab,
  User,
  PostComment,
  PostType,
  PollOption,
  ViewUserProfile,
} from '@/types';
import { useAuth } from './AuthContext';
import { supabase } from '@/lib/supabase';

export interface LocationSelection {
  location: string;
  mapCoords: {
    latitude: number;
    longitude: number;
  };
}

interface CreatePostPayload {
  title: string;
  content: string;
  category: PostCategory;
  postType?: PostType;
  pollOptions?: string[];
  images?: string[];
  location: string;
  mapCoords?: {
    latitude: number;
    longitude: number;
  };
  eventDate?: string;
  status?: 'open' | 'in-progress' | 'resolved';
}

interface PostContextType {
  posts: VillagePost[];
  refreshPosts: () => Promise<void>;
  activeCategory: FilterCategory;
  setActiveCategory: (cat: FilterCategory) => void;
  selectedTab: NavigationTab;
  setSelectedTab: (tab: NavigationTab) => void;
  isCreateModalOpen: boolean;
  setIsCreateModalOpen: (open: boolean) => void;
  isNotificationsOpen: boolean;
  setIsNotificationsOpen: (open: boolean) => void;
  prefilledLocation: LocationSelection | null;
  setPrefilledLocation: (loc: LocationSelection | null) => void;
  openCreatePostWithLocation: (loc: LocationSelection) => void;
  viewingProfileUser: ViewUserProfile | null;
  setViewingProfileUser: (user: ViewUserProfile | null) => void;
  activeDirectChatUser: ViewUserProfile | null;
  setActiveDirectChatUser: (user: ViewUserProfile | null) => void;
  openChatWithUser: (user: ViewUserProfile) => void;
  activeCommentPost: VillagePost | null;
  setActiveCommentPost: (post: VillagePost | null) => void;
  selectedMapPost: VillagePost | null;
  setSelectedMapPost: (post: VillagePost | null) => void;
  goBack: () => boolean;
  createPost: (payload: CreatePostPayload) => Promise<{ success: boolean; error?: string }>;
  deletePost: (postId: string) => Promise<{ success: boolean; error?: string }>;
  toggleLike: (postId: string) => Promise<void>;
  votePoll: (postId: string, optionId: string) => Promise<{ success: boolean; error?: string }>;
  addComment: (postId: string, commentText: string) => Promise<{ success: boolean; error?: string }>;
  deleteComment: (commentId: string) => Promise<{ success: boolean; error?: string }>;
  canUserPostInCategory: (category: PostCategory, user: User | null) => boolean;
  canUserDeletePost: (post: VillagePost, user: User | null) => boolean;
  isLoading: boolean;
}

const PostContext = createContext<PostContextType | undefined>(undefined);

export function PostProvider({ children }: { children: React.ReactNode }) {
  const { currentUser } = useAuth();
  const [posts, setPosts] = useState<VillagePost[]>([]);
  const [activeCategory, setActiveCategory] = useState<FilterCategory>('all');
  const [selectedTab, setSelectedTabState] = useState<NavigationTab>('home');
  const [tabHistory, setTabHistory] = useState<NavigationTab[]>(['home']);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [prefilledLocation, setPrefilledLocation] = useState<LocationSelection | null>(null);
  const [viewingProfileUser, setViewingProfileUser] = useState<ViewUserProfile | null>(null);
  const [activeDirectChatUser, setActiveDirectChatUser] = useState<ViewUserProfile | null>(null);
  const [activeCommentPost, setActiveCommentPost] = useState<VillagePost | null>(null);
  const [selectedMapPost, setSelectedMapPost] = useState<VillagePost | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (activeCommentPost) {
      const refreshedPost = posts.find((post) => post.id === activeCommentPost.id) || null;
      queueMicrotask(() => setActiveCommentPost(refreshedPost));
    }
    if (selectedMapPost) {
      const refreshedPost = posts.find((post) => post.id === selectedMapPost.id) || null;
      queueMicrotask(() => setSelectedMapPost(refreshedPost));
    }
  }, [posts, activeCommentPost?.id, selectedMapPost?.id]);

  // Keep a ref to latest navigation & modal states for hardware back handling
  const stateRef = useRef({
    activeCommentPost,
    isCreateModalOpen,
    isNotificationsOpen,
    viewingProfileUser,
    activeDirectChatUser,
    selectedMapPost,
    tabHistory,
    selectedTab,
  });

  useLayoutEffect(() => {
    stateRef.current = {
      activeCommentPost,
      isCreateModalOpen,
      isNotificationsOpen,
      viewingProfileUser,
      activeDirectChatUser,
      selectedMapPost,
      tabHistory,
      selectedTab,
    };
  }, [
    activeCommentPost,
    isCreateModalOpen,
    isNotificationsOpen,
    viewingProfileUser,
    activeDirectChatUser,
    selectedMapPost,
    tabHistory,
    selectedTab,
  ]);

  useEffect(() => {
    if (!currentUser) {
      return;
    }

    void loadPosts();
    const channel = supabase
      .channel(`village-feed-${currentUser.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, () => void loadPosts())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'post_images' }, () => void loadPosts())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'post_likes' }, () => void loadPosts())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, () => void loadPosts())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_options' }, () => void loadPosts())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_votes' }, () => void loadPosts())
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [currentUser?.id]);

  const openCreatePostWithLocation = (loc: LocationSelection) => {
    setPrefilledLocation(loc);
    setIsCreateModalOpen(true);
  };

  async function loadPosts() {
    try {
      const { data, error } = await supabase
        .from('posts')
        .select(`
          *,
          author:profiles!posts_author_id_fkey(id, username, full_name, role, village, ward, avatar_path),
          post_images(storage_path),
          post_likes(user_id),
          comments(id, author_id, content, created_at, author:profiles!comments_author_id_fkey(id, username, full_name, role, avatar_path)),
          poll_options(id, text, poll_votes(user_id))
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      const mappedPosts: VillagePost[] = (data || []).map((row: any) => {
        const author = row.author;
        const getAvatar = (path: string | null) => path
          ? path.startsWith('http') ? path : supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
          : '';
        const comments: PostComment[] = (row.comments || []).map((comment: any) => ({
          id: comment.id,
          authorId: comment.author_id,
          authorName: comment.author?.full_name || 'Villager',
          authorUsername: comment.author?.username,
          authorRole: comment.author?.role || 'user',
          authorAvatar: getAvatar(comment.author?.avatar_path || null),
          authorTitle: comment.author?.role === 'admin' ? 'Village Council Admin' : 'Resident Villager',
          content: comment.content,
          createdAt: comment.created_at,
        }));
        const pollOptions: PollOption[] = (row.poll_options || []).map((option: any) => {
          const voterIds = (option.poll_votes || []).map((vote: any) => vote.user_id);
          return { id: option.id, text: option.text, votesCount: voterIds.length, voterIds };
        });

        return {
          id: row.id,
          title: row.title,
          content: row.content,
          category: row.category,
          postType: row.post_type,
          pollOptions: pollOptions.length ? pollOptions : undefined,
          images: (row.post_images || []).map((image: any) => image.storage_path.startsWith('http')
            ? image.storage_path
            : supabase.storage.from('post-images').getPublicUrl(image.storage_path).data.publicUrl),
          authorId: row.author_id,
          authorName: author?.full_name || 'Villager',
          authorUsername: author?.username,
          authorRole: author?.role || 'user',
          authorTitle: author?.role === 'admin' ? 'Village Council Admin' : 'Resident Villager',
          authorAvatar: getAvatar(author?.avatar_path || null),
          village: row.village,
          location: row.location,
          mapCoords: row.latitude != null && row.longitude != null
            ? { latitude: row.latitude, longitude: row.longitude }
            : undefined,
          createdAt: row.created_at,
          likesCount: row.post_likes?.length || 0,
          likedBy: (row.post_likes || []).map((like: any) => like.user_id),
          commentsCount: comments.length,
          comments,
          status: row.issue_status || undefined,
          eventDate: row.event_date || undefined,
        };
      });
      setPosts(mappedPosts);
    } catch (error) {
      console.error('Failed to load village posts:', error);
    } finally {
      setIsLoading(false);
    }
  }

  const setSelectedTab = (tab: NavigationTab) => {
    if (tab === stateRef.current.selectedTab) return;
    const currentHistory = stateRef.current.tabHistory;
    let nextHistory: NavigationTab[];
    if (tab === 'home') {
      nextHistory = ['home'];
    } else {
      nextHistory = currentHistory[currentHistory.length - 1] === tab
        ? currentHistory
        : [...currentHistory, tab];
    }
    stateRef.current = {
      ...stateRef.current,
      tabHistory: nextHistory,
      selectedTab: tab,
    };
    setTabHistory(nextHistory);
    setSelectedTabState(tab);
  };

  const openChatWithUser = (user: ViewUserProfile) => {
    setViewingProfileUser(null);
    setActiveDirectChatUser(user);
    setSelectedTab('messages');
  };

  const goBack = useCallback((): boolean => {
    const {
      viewingProfileUser: currentViewingProfile,
      activeDirectChatUser: currentDirectChat,
      isNotificationsOpen: currentNotificationsOpen,
      activeCommentPost: currentCommentPost,
      isCreateModalOpen: currentCreateModal,
      selectedMapPost: currentMapPost,
      selectedTab: currentTab,
    } = stateRef.current;

    // 1. If viewing another person's profile pop-up -> close it
    if (currentViewingProfile) {
      setViewingProfileUser(null);
      return true;
    }

    // 2. If viewing a direct chat thread -> close it
    if (currentDirectChat) {
      setActiveDirectChatUser(null);
      return true;
    }

    // 3. If notifications screen is open -> close it
    if (currentNotificationsOpen) {
      setIsNotificationsOpen(false);
      return true;
    }

    // 4. If comments modal is open -> close it
    if (currentCommentPost) {
      setActiveCommentPost(null);
      return true;
    }

    // 5. If create post modal is open -> close it
    if (currentCreateModal) {
      setIsCreateModalOpen(false);
      return true;
    }

    // 6. Home is the app's root screen; allow Android to exit from here.
    if (currentTab === 'home') {
      if (Platform.OS === 'android' && BackHandler?.exitApp) {
        BackHandler.exitApp();
        return true;
      }
      return false;
    }

    // 7. If a map pin is selected (on map tab) -> deselect it first.
    if (currentMapPost) {
      setSelectedMapPost(null);
      return true;
    }

    // 8. Any other section returns directly to Home.
    stateRef.current = {
      ...stateRef.current,
      tabHistory: ['home'],
      selectedTab: 'home',
    };
    setTabHistory(['home']);
    setSelectedTabState('home');
    return true;
  }, []);

  const canUserPostInCategory = (category: PostCategory, user: User | null): boolean => {
    if (!user) return false;
    // Admin can post in all 4 categories
    if (user.role === 'admin') return true;
    // Villagers can ONLY post in 'issues' and 'festivals'
    return category === 'issues' || category === 'festivals';
  };

  const canUserDeletePost = (post: VillagePost, user: User | null): boolean => {
    if (!user) return false;
    // Admin can delete ANYTHING from all 4 sections
    if (user.role === 'admin') return true;
    // Normal user can only delete their own post
    return post.authorId === user.id;
  };

  const createPost = async (payload: CreatePostPayload): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser) {
      return { success: false, error: 'You must be logged in to create a post.' };
    }

    // Role check: Only admin can post in announcement or news
    if (!canUserPostInCategory(payload.category, currentUser)) {
      return {
        success: false,
        error: `As a resident villager, you can only post in 'Issues' and 'Festivals'. Announcements and News are reserved for Panchayat Admins.`,
      };
    }

    if (!payload.title.trim()) {
      return { success: false, error: 'Title is required.' };
    }
    if (!payload.content.trim()) {
      return { success: false, error: 'Content description is required.' };
    }

    const { data: newPost, error: postError } = await supabase
      .from('posts')
      .insert({
        author_id: currentUser.id,
        village: currentUser.village || 'Chinnalapatti',
        title: payload.title.trim(),
        content: payload.content.trim(),
        category: payload.category,
        post_type: payload.postType || 'regular',
        location: payload.location.trim() || 'Chinnalapatti, Tamil Nadu',
        latitude: payload.mapCoords?.latitude ?? null,
        longitude: payload.mapCoords?.longitude ?? null,
        issue_status: payload.category === 'issues' ? (payload.status || 'open') : null,
        event_date: payload.category === 'festivals' ? payload.eventDate || null : null,
      })
      .select('id')
      .single();
    if (postError) return { success: false, error: postError.message };

    try {
      if (payload.postType === 'poll' && payload.pollOptions?.length) {
        const { error } = await supabase.from('poll_options').insert(
          payload.pollOptions.filter((option) => option.trim()).map((text) => ({ post_id: newPost.id, text: text.trim() }))
        );
        if (error) throw error;
      }

      if (payload.images?.length) {
        const imageRows: { post_id: string; storage_path: string }[] = [];
        for (const [index, uri] of payload.images.entries()) {
          if (/^https?:\/\//i.test(uri)) {
            imageRows.push({ post_id: newPost.id, storage_path: uri });
            continue;
          }
          const file = new ExpoFile(uri);
          if (!file.exists) throw new Error('The selected photo is no longer available. Please choose it again.');
          const extension = file.extension.replace(/^\./, '') || 'jpg';
          const path = `${currentUser.id}/${newPost.id}/${Date.now()}-${index}.${extension}`;
          const { error: uploadError } = await supabase.storage.from('post-images').upload(
            path,
            await file.bytes(),
            { contentType: file.type || 'image/jpeg' }
          );
          if (uploadError) throw uploadError;
          imageRows.push({ post_id: newPost.id, storage_path: path });
        }
        const { error } = await supabase.from('post_images').insert(imageRows);
        if (error) throw error;
      }
    } catch (error) {
      await supabase.from('posts').delete().eq('id', newPost.id);
      return { success: false, error: error instanceof Error ? error.message : 'Failed to save post details.' };
    }

    await loadPosts();
    return { success: true };
  };

  const deletePost = async (postId: string): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser) {
      return { success: false, error: 'You must be logged in.' };
    }

    const postToDelete = posts.find((p) => p.id === postId);
    if (!postToDelete) {
      return { success: false, error: 'Post not found.' };
    }

    if (!canUserDeletePost(postToDelete, currentUser)) {
      return {
        success: false,
        error: 'Permission denied: You can only delete your own posts unless you are an Admin.',
      };
    }

    const { error } = await supabase.from('posts').delete().eq('id', postId);
    if (error) return { success: false, error: error.message };
    setPosts((previous) => previous.filter((post) => post.id !== postId));

    if (activeCommentPost?.id === postId) {
      setActiveCommentPost(null);
    }
    if (selectedMapPost?.id === postId) {
      setSelectedMapPost(null);
    }

    return { success: true };
  };

  const toggleLike = async (postId: string) => {
    if (!currentUser) return;
    const post = posts.find((item) => item.id === postId);
    if (!post) return;
    const alreadyLiked = post.likedBy.includes(currentUser.id);
    const result = alreadyLiked
      ? await supabase.from('post_likes').delete().eq('post_id', postId).eq('user_id', currentUser.id)
      : await supabase.from('post_likes').insert({ post_id: postId, user_id: currentUser.id });
    if (result.error) console.error('Failed to update post like:', result.error.message);
    else await loadPosts();
  };

  const votePoll = async (postId: string, optionId: string): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser) {
      return { success: false, error: 'You must be logged in to vote.' };
    }

    const postToVote = posts.find((post) => post.id === postId);
    if (!postToVote?.pollOptions) return { success: false, error: 'Poll not found.' };
    const selectedOption = postToVote.pollOptions.find((option) => option.id === optionId);
    if (!selectedOption) return { success: false, error: 'Poll option not found.' };
    const alreadyVoted = selectedOption.voterIds.includes(currentUser.id);
    const result = alreadyVoted
      ? await supabase.from('poll_votes').delete().eq('post_id', postId).eq('user_id', currentUser.id)
      : await supabase.from('poll_votes').upsert(
          { post_id: postId, option_id: optionId, user_id: currentUser.id },
          { onConflict: 'post_id,user_id' }
        );
    if (result.error) return { success: false, error: result.error.message };
    await loadPosts();
    return { success: true };
  };

  const addComment = async (postId: string, commentText: string): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser) {
      return { success: false, error: 'You must be logged in to comment.' };
    }
    const trimmed = commentText.trim();
    if (!trimmed) {
      return { success: false, error: 'Comment cannot be empty.' };
    }

    const { error } = await supabase.from('comments').insert({
      post_id: postId,
      author_id: currentUser.id,
      content: trimmed,
    });
    if (error) return { success: false, error: error.message };
    await loadPosts();
    return { success: true };
  };

  const deleteComment = async (commentId: string): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser) return { success: false, error: 'You must be signed in to delete comments.' };
    const { error } = await supabase.from('comments').delete().eq('id', commentId);
    if (error) return { success: false, error: error.message };
    await loadPosts();
    return { success: true };
  };

  return (
    <PostContext.Provider
      value={{
        posts,
        refreshPosts: loadPosts,
        activeCategory,
        setActiveCategory,
        selectedTab,
        setSelectedTab,
        isCreateModalOpen,
        setIsCreateModalOpen,
        isNotificationsOpen,
        setIsNotificationsOpen,
        prefilledLocation,
        setPrefilledLocation,
        openCreatePostWithLocation,
        viewingProfileUser,
        setViewingProfileUser,
        activeDirectChatUser,
        setActiveDirectChatUser,
        openChatWithUser,
        activeCommentPost,
        setActiveCommentPost,
        selectedMapPost,
        setSelectedMapPost,
        goBack,
        createPost,
        deletePost,
        toggleLike,
        votePoll,
        addComment,
        deleteComment,
        canUserPostInCategory,
        canUserDeletePost,
        isLoading,
      }}
    >
      {children}
    </PostContext.Provider>
  );
}

export function usePosts() {
  const context = useContext(PostContext);
  if (!context) {
    throw new Error('usePosts must be used within a PostProvider');
  }
  return context;
}
