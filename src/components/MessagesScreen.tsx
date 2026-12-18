import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Image,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { VillageTheme } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { usePosts } from '@/context/PostContext';
import { ChatConversation, ChatMessage, ViewUserProfile } from '@/types';
import { supabase } from '@/lib/supabase';
import { RelativeTimeText } from './RelativeTimeText';

export function MessagesScreen() {
  const { currentUser } = useAuth();
  const {
    activeDirectChatUser,
    setActiveDirectChatUser,
    setViewingProfileUser,
  } = usePosts();

  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [messagesMap, setMessagesMap] = useState<Record<string, ChatMessage[]>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [activeConv, setActiveConv] = useState<ChatConversation | null>(null);
  const [messageInput, setMessageInput] = useState('');
  const [isMarkingAllRead, setIsMarkingAllRead] = useState(false);
  const messagesScrollRef = useRef<ScrollView>(null);

  async function loadConversations() {
    if (!currentUser) return;
    const { data, error } = await supabase
      .from('conversation_members')
      .select(`
        conversation_id,
        last_read_at,
        conversation:conversations!conversation_members_conversation_id_fkey(
          id,
          conversation_members(user_id, profile:profiles!conversation_members_user_id_fkey(id, username, full_name, role, avatar_path)),
          messages(id, sender_id, content, created_at)
        )
      `)
      .eq('user_id', currentUser.id);
    if (error) {
      console.error('Failed to load conversations:', error.message);
      return;
    }

    const mapped: ChatConversation[] = (data || []).flatMap((membership: any) => {
      const conversation = membership.conversation;
      const peer = conversation?.conversation_members?.find((member: any) => member.user_id !== currentUser.id)?.profile;
      if (!conversation || !peer) return [];
      const messages = [...(conversation.messages || [])].sort(
        (first: any, second: any) => first.created_at.localeCompare(second.created_at)
      );
      const lastMessage = messages[messages.length - 1];
      const unreadCount = messages.filter((message: any) =>
        message.sender_id !== currentUser.id &&
        (!membership.last_read_at || message.created_at > membership.last_read_at)
      ).length;
      const avatar = peer.avatar_path
        ? peer.avatar_path.startsWith('http')
          ? peer.avatar_path
          : supabase.storage.from('avatars').getPublicUrl(peer.avatar_path).data.publicUrl
        : '';
      return [{
        id: conversation.id,
        participantId: peer.id,
        participantName: peer.full_name,
        participantUsername: peer.username,
        participantRole: peer.role,
        participantAvatar: avatar,
        participantTitle: peer.role === 'admin' ? 'Village Council Admin' : 'Resident Villager',
        lastMessage: lastMessage?.content || '',
        lastMessageTime: lastMessage?.created_at || '',
        unreadCount,
      }];
    });
    setConversations(mapped.sort((first, second) => second.lastMessageTime.localeCompare(first.lastMessageTime)));
  }

  const markConversationsRead = async (conversationId: string | null = null) => {
    const { error } = await supabase.rpc('mark_conversations_read', {
      target_conversation_id: conversationId,
    });
    if (error) {
      console.error('Failed to mark conversations read:', error.message);
      return false;
    }
    await loadConversations();
    return true;
  };

  const loadMessages = async (conversation: ChatConversation) => {
    if (!currentUser) return;
    const { data, error } = await supabase
      .from('messages')
      .select('id, sender_id, content, created_at, conversation_id')
      .eq('conversation_id', conversation.id)
      .order('created_at', { ascending: true });
    if (error) {
      console.error('Failed to load messages:', error.message);
      return;
    }
    setMessagesMap((previous) => ({
      ...previous,
      [conversation.id]: (data || []).map((message) => ({
        id: message.id,
        senderId: message.sender_id,
        receiverId: message.sender_id === currentUser.id ? conversation.participantId : currentUser.id,
        text: message.content,
        timestamp: message.created_at,
        isMe: message.sender_id === currentUser.id,
      })),
    }));
  };

  useEffect(() => {
    if (!currentUser) {
      return;
    }
    queueMicrotask(() => void loadConversations());
    const channel = supabase
      .channel(`conversation-list-${currentUser.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => void loadConversations())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversation_members' }, () => void loadConversations())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [currentUser?.id]);

  useEffect(() => {
    if (!activeDirectChatUser || !currentUser) return;
    let cancelled = false;
    const openConversation = async () => {
      const existing = conversations.find((conversation) => conversation.participantId === activeDirectChatUser.id);
      if (existing) {
        setActiveConv(existing);
        return;
      }
      const { data, error } = await supabase.rpc('start_direct_conversation', { peer_user_id: activeDirectChatUser.id });
      if (error) {
        console.error('Failed to start conversation:', error.message);
        return;
      }
      const newConversation: ChatConversation = {
        id: data,
        participantId: activeDirectChatUser.id,
        participantName: activeDirectChatUser.name,
        participantUsername: activeDirectChatUser.username,
        participantRole: activeDirectChatUser.role,
        participantAvatar: activeDirectChatUser.avatar,
        participantTitle: activeDirectChatUser.title,
        lastMessage: 'Start a conversation',
        lastMessageTime: '',
        unreadCount: 0,
      };
      if (!cancelled) {
        setActiveConv(newConversation);
        setConversations((previous) => [newConversation, ...previous]);
        await loadConversations();
      }
    };
    void openConversation();
    return () => { cancelled = true; };
  }, [activeDirectChatUser?.id, currentUser?.id, conversations]);

  useEffect(() => {
    if (!activeConv || !currentUser) return;
    let refreshInProgress = false;
    const refreshMessages = async () => {
      if (refreshInProgress) return;
      refreshInProgress = true;
      try {
        await loadMessages(activeConv);
      } finally {
        refreshInProgress = false;
      }
    };
    void refreshMessages();
    void markConversationsRead(activeConv.id);
    const refreshInterval = setInterval(() => void refreshMessages(), 3000);
    const channel = supabase
      .channel(`messages-${activeConv.id}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'messages', filter: `conversation_id=eq.${activeConv.id}`,
      }, () => {
        void refreshMessages();
        void markConversationsRead(activeConv.id);
      })
      .subscribe();
    return () => {
      clearInterval(refreshInterval);
      void supabase.removeChannel(channel);
    };
  }, [activeConv?.id, currentUser?.id]);

  const filteredConversations = conversations.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.participantName.toLowerCase().includes(q) ||
      (c.participantUsername && c.participantUsername.toLowerCase().includes(q)) ||
      c.lastMessage.toLowerCase().includes(q)
    );
  });

  const handleOpenConversation = (conv: ChatConversation) => {
    // Mark as read
    setConversations((prev) => prev.map((item) => item.id === conv.id ? { ...item, unreadCount: 0 } : item));
    setActiveConv(conv);
    void markConversationsRead(conv.id);
  };

  const handleSendMessage = async () => {
    if (!activeConv || !messageInput.trim()) return;
    if (!currentUser) return;
    const { error } = await supabase.from('messages').insert({
      conversation_id: activeConv.id,
      sender_id: currentUser.id,
      content: messageInput.trim(),
    });
    if (error) {
      console.error('Failed to send message:', error.message);
      return;
    }
    setMessageInput('');
    await loadMessages(activeConv);
    await loadConversations();
    void markConversationsRead(activeConv.id);
  };

  const handleMarkAllAsRead = async () => {
    if (!currentUser || isMarkingAllRead) return;
    setIsMarkingAllRead(true);
    const marked = await markConversationsRead();
    if (marked) {
      setConversations((previous) => previous.map((conversation) => ({ ...conversation, unreadCount: 0 })));
    } else {
      Alert.alert('Could not mark messages as read', 'Please try again.');
    }
    setIsMarkingAllRead(false);
  };

  const handleDeleteMessage = (message: ChatMessage) => {
    const deleteForEveryone = async () => {
      const { error } = await supabase.from('messages').delete().eq('id', message.id);
      if (error) {
        Alert.alert('Could not delete message', error.message);
        return;
      }
      if (activeConv) {
        await loadMessages(activeConv);
        await loadConversations();
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Delete this message for everyone?')) void deleteForEveryone();
      return;
    }

    Alert.alert('Delete message?', 'This message will be removed for both participants.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete for everyone', style: 'destructive', onPress: () => void deleteForEveryone() },
    ]);
  };

  const currentMessages = activeConv ? messagesMap[activeConv.id] || [] : [];

  return (
    <SafeAreaView style={styles.safeContainer} edges={['top']}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <View>
            <Text style={styles.headerTitle}>Village Messages</Text>
            <Text style={styles.headerSubtitle}>
              Direct chat with local council & villagers
            </Text>
          </View>
          <TouchableOpacity
            style={styles.markAllReadButton}
            onPress={() => void handleMarkAllAsRead()}
            disabled={isMarkingAllRead}
            accessibilityLabel="Mark all messages as read"
            activeOpacity={0.75}
          >
            <Ionicons name="checkmark-done" size={16} color={VillageTheme.colors.primary} />
            <Text style={styles.markAllReadText}>{isMarkingAllRead ? 'Marking...' : 'Mark all read'}</Text>
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search villagers or messages..."
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Conversations List */}
      <FlatList
        data={filteredConversations}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="chatbubbles-outline" size={48} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No Conversations Found</Text>
            <Text style={styles.emptySubtitle}>
              You can message any villager or leader by tapping their profile on any post!
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const hasAvatar = item.participantAvatar && item.participantAvatar.length > 0;
          return (
            <TouchableOpacity
              style={styles.conversationCard}
              onPress={() => handleOpenConversation(item)}
              activeOpacity={0.7}
            >
              {/* Avatar or Initials circle */}
              {hasAvatar ? (
                <Image source={{ uri: item.participantAvatar }} style={styles.convAvatar} />
              ) : (
                <View style={styles.initialsAvatar}>
                  <Text style={styles.initialsText}>
                    {item.participantName.charAt(0).toUpperCase()}
                  </Text>
                </View>
              )}

              {/* Text Info */}
              <View style={styles.convInfo}>
                <View style={styles.convTopRow}>
                  <View style={styles.nameBadgeRow}>
                    <Text style={styles.participantName} numberOfLines={1}>
                      {item.participantName}
                    </Text>
                    {item.participantRole === 'admin' ? (
                      <View style={styles.adminMiniBadge}>
                        <Ionicons name="shield-checkmark" size={10} color="#92400E" />
                        <Text style={styles.adminMiniText}>Admin</Text>
                      </View>
                    ) : (
                      <View style={styles.userMiniBadge}>
                        <Ionicons name="person" size={9} color="#0369A1" />
                        <Text style={styles.userMiniText}>Villager</Text>
                      </View>
                    )}
                  </View>
                  {item.lastMessageTime ? <RelativeTimeText style={styles.timeText} timestamp={item.lastMessageTime} /> : null}
                </View>

                <View style={styles.convBottomRow}>
                  <Text style={styles.lastMessageText} numberOfLines={1}>
                    {item.lastMessage}
                  </Text>
                  {item.unreadCount > 0 && (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadBadgeText}>{item.unreadCount}</Text>
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {/* ===================== DIRECT CHAT MODAL ===================== */}
      <Modal
        visible={activeConv !== null}
        animationType="slide"
        onRequestClose={() => {
          setActiveConv(null);
          setActiveDirectChatUser(null);
        }}
      >
        <SafeAreaView style={styles.chatModalContainer} edges={['top', 'bottom']}>
          {/* Chat Header */}
          <View style={styles.chatHeader}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => {
                setActiveConv(null);
                setActiveDirectChatUser(null);
              }}
            >
              <Ionicons name="chevron-back" size={24} color={VillageTheme.colors.textPrimary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.chatHeaderUser}
              onPress={() => {
                if (activeConv) {
                  setViewingProfileUser({
                    id: activeConv.participantId,
                    name: activeConv.participantName,
                    username: activeConv.participantUsername,
                    role: activeConv.participantRole,
                    avatar: activeConv.participantAvatar,
                    title: activeConv.participantTitle,
                    village: 'Chinnalapatti',
                  });
                }
              }}
              activeOpacity={0.8}
            >
              {activeConv?.participantAvatar ? (
                <Image source={{ uri: activeConv.participantAvatar }} style={styles.chatAvatar} />
              ) : (
                <View style={[styles.initialsAvatar, { width: 38, height: 38, borderRadius: 19 }]}>
                  <Text style={styles.initialsText}>
                    {activeConv?.participantName.charAt(0).toUpperCase()}
                  </Text>
                </View>
              )}
              <View style={styles.chatHeaderInfo}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={styles.chatHeaderName} numberOfLines={1}>
                    {activeConv?.participantName}
                  </Text>
                  {activeConv?.participantRole === 'admin' && (
                    <Ionicons name="shield-checkmark" size={13} color="#92400E" />
                  )}
                </View>
                <Text style={styles.chatHeaderSub} numberOfLines={1}>
                  {activeConv?.participantTitle} • Active
                </Text>
              </View>
            </TouchableOpacity>

          </View>

          {/* Messages History List */}
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ flex: 1 }}
          >
            <ScrollView
              ref={messagesScrollRef}
              contentContainerStyle={styles.messagesScroll}
              showsVerticalScrollIndicator={false}
              onContentSizeChange={() => messagesScrollRef.current?.scrollToEnd({ animated: true })}
            >
              {/* Encryption Banner */}
              <View style={styles.encryptionNotice}>
                <Ionicons name="lock-closed" size={12} color="#059669" />
                <Text style={styles.encryptionText}>
                  Direct village message between community members
                </Text>
              </View>

              {currentMessages.map((msg) => (
                <View
                  key={msg.id}
                  style={[
                    styles.messageBubbleWrapper,
                    msg.isMe ? styles.myBubbleWrapper : styles.otherBubbleWrapper,
                  ]}
                >
                  <TouchableOpacity
                    style={[
                      styles.messageBubble,
                      msg.isMe ? styles.myBubble : styles.otherBubble,
                    ]}
                    onLongPress={msg.isMe ? () => handleDeleteMessage(msg) : undefined}
                    delayLongPress={450}
                    activeOpacity={1}
                    accessibilityHint={msg.isMe ? 'Long press to delete your message for both participants' : undefined}
                  >
                    <Text
                      style={[
                        styles.messageText,
                        msg.isMe ? styles.myMessageText : styles.otherMessageText,
                      ]}
                    >
                      {msg.text}
                    </Text>
                    <RelativeTimeText
                      style={[
                        styles.messageTime,
                        msg.isMe ? styles.myMessageTime : styles.otherMessageTime,
                      ]}
                      timestamp={msg.timestamp}
                    />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>

            {/* Message Input Bar */}
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.messageTextInput}
                placeholder={`Message ${activeConv?.participantName.split(' ')[0]}...`}
                placeholderTextColor="#94A3B8"
                value={messageInput}
                onChangeText={setMessageInput}
                multiline
              />
              <TouchableOpacity
                style={[
                  styles.sendButton,
                  messageInput.trim().length === 0 && styles.sendButtonDisabled,
                ]}
                onPress={handleSendMessage}
                disabled={messageInput.trim().length === 0}
                activeOpacity={0.8}
              >
                <Ionicons name="send" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: VillageTheme.colors.background,
  },
  header: {
    backgroundColor: VillageTheme.colors.surface,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: VillageTheme.colors.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: VillageTheme.colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 12,
    color: VillageTheme.colors.textMuted,
    marginTop: 2,
  },
  markAllReadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#B7DEC0',
  },
  markAllReadText: {
    fontSize: 11,
    fontWeight: '700',
    color: VillageTheme.colors.primary,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 8,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: VillageTheme.colors.textPrimary,
  },
  listContent: {
    padding: 14,
    paddingBottom: 90,
  },
  conversationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: VillageTheme.colors.surface,
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: VillageTheme.colors.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
    gap: 12,
  },
  convAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
  },
  initialsAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: VillageTheme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  initialsText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  convInfo: {
    flex: 1,
  },
  convTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  nameBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    marginRight: 6,
  },
  participantName: {
    fontSize: 14,
    fontWeight: '700',
    color: VillageTheme.colors.textPrimary,
  },
  adminMiniBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
  },
  adminMiniText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#92400E',
  },
  userMiniBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
  },
  userMiniText: {
    fontSize: 9,
    fontWeight: '600',
    color: '#0369A1',
  },
  timeText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  convBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lastMessageText: {
    fontSize: 12.5,
    color: VillageTheme.colors.textSecondary,
    flex: 1,
    marginRight: 8,
  },
  unreadBadge: {
    backgroundColor: VillageTheme.colors.primary,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  unreadBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 30,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: VillageTheme.colors.textPrimary,
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: VillageTheme.colors.textMuted,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 18,
  },
  chatModalContainer: {
    flex: 1,
    backgroundColor: VillageTheme.colors.background,
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: VillageTheme.colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: VillageTheme.colors.borderLight,
  },
  backButton: {
    padding: 6,
    marginRight: 4,
  },
  chatHeaderUser: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  chatAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#E2E8F0',
  },
  chatHeaderInfo: {
    flex: 1,
  },
  chatHeaderName: {
    fontSize: 15,
    fontWeight: '700',
    color: VillageTheme.colors.textPrimary,
  },
  chatHeaderSub: {
    fontSize: 11,
    color: VillageTheme.colors.textMuted,
  },
  messagesScroll: {
    padding: 16,
    paddingBottom: 20,
  },
  encryptionNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 16,
    alignSelf: 'center',
  },
  encryptionText: {
    fontSize: 11,
    color: '#065F46',
    fontWeight: '500',
  },
  messageBubbleWrapper: {
    marginBottom: 12,
    maxWidth: '80%',
  },
  myBubbleWrapper: {
    alignSelf: 'flex-end',
  },
  otherBubbleWrapper: {
    alignSelf: 'flex-start',
  },
  messageBubble: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  myBubble: {
    backgroundColor: VillageTheme.colors.primary,
    borderBottomRightRadius: 3,
  },
  otherBubble: {
    backgroundColor: VillageTheme.colors.surface,
    borderBottomLeftRadius: 3,
    borderWidth: 1,
    borderColor: VillageTheme.colors.borderLight,
  },
  messageText: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  myMessageText: {
    color: '#FFFFFF',
  },
  otherMessageText: {
    color: VillageTheme.colors.textPrimary,
  },
  messageTime: {
    fontSize: 10,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  myMessageTime: {
    color: 'rgba(255, 255, 255, 0.7)',
  },
  otherMessageTime: {
    color: '#94A3B8',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: VillageTheme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: VillageTheme.colors.borderLight,
    gap: 8,
  },
  messageTextInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 100,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 13.5,
    color: VillageTheme.colors.textPrimary,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: VillageTheme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
});
