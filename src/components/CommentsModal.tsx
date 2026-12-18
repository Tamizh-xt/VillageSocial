import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { VillageTheme } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { usePosts } from '@/context/PostContext';
import { PostComment } from '@/types';
import { RelativeTimeText } from './RelativeTimeText';

export function CommentsModal() {
  const { currentUser, isAdmin } = useAuth();
  const {
    activeCommentPost,
    setActiveCommentPost,
    addComment,
    deleteComment,
    setViewingProfileUser,
  } = usePosts();
  const [commentText, setCommentText] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  if (!activeCommentPost) return null;

  const comments = activeCommentPost.comments || [];

  const handleClose = () => {
    setCommentText('');
    setErrorMessage('');
    setActiveCommentPost(null);
  };

  const handleSendComment = async () => {
    if (!commentText.trim()) return;

    const res = await addComment(activeCommentPost.id, commentText);
    if (res.success) {
      setCommentText('');
      setErrorMessage('');
    } else {
      setErrorMessage(res.error || 'Failed to post comment.');
    }
  };

  const handleDeleteComment = (comment: PostComment) => {
    const canDelete = isAdmin || comment.authorId === currentUser?.id;
    if (!canDelete) return;

    const performDelete = async () => {
      const result = await deleteComment(comment.id);
      if (!result.success) {
        setErrorMessage(result.error || 'Failed to delete comment.');
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Delete this comment?')) void performDelete();
      return;
    }

    Alert.alert('Delete comment?', 'This comment will be permanently removed.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void performDelete() },
    ]);
  };

  return (
    <Modal
      visible={!!activeCommentPost}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalOverlay}
      >
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={styles.headerLeft}>
              <View style={styles.commentIconWrap}>
                <Ionicons
                  name="chatbubbles"
                  size={18}
                  color={VillageTheme.colors.primary}
                />
              </View>
              <View>
                <Text style={styles.headerTitle}>Village Comments</Text>
                <Text style={styles.headerSubtitle}>
                  {comments.length} {comments.length === 1 ? 'comment' : 'comments'}
                </Text>
              </View>
            </View>

            <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={VillageTheme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Post Snippet Reference */}
          <View style={styles.postSnippet}>
            <Text style={styles.snippetTitle} numberOfLines={1}>
              {activeCommentPost.title}
            </Text>
            <Text style={styles.snippetAuthor}>
              by {activeCommentPost.authorName} ({activeCommentPost.authorTitle})
            </Text>
          </View>

          {/* Error Notice */}
          {errorMessage ? (
            <View style={styles.errorNotice}>
              <Text style={styles.errorNoticeText}>{errorMessage}</Text>
            </View>
          ) : null}

          {/* Comments List */}
          <FlatList
            data={comments}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.commentsList}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }: { item: PostComment }) => {
              const isItemAdmin = item.authorRole === 'admin';
              const hasCommentAvatar = item.authorAvatar && item.authorAvatar.trim().length > 0;
              return (
                <View style={styles.commentItem}>
                  <TouchableOpacity
                    onPress={() => {
                      setViewingProfileUser({
                        id: item.authorId,
                        name: item.authorName,
                        username: item.authorUsername,
                        role: item.authorRole,
                        avatar: item.authorAvatar,
                        title: item.authorTitle,
                        village: 'Chinnalapatti',
                      });
                    }}
                    activeOpacity={0.7}
                  >
                    {hasCommentAvatar ? (
                      <Image
                        source={{ uri: item.authorAvatar }}
                        style={styles.commentAvatar}
                        defaultSource={require('@/assets/images/icon.png')}
                      />
                    ) : (
                      <View style={[styles.commentAvatar, styles.commentInitialsAvatar]}>
                        <Text style={styles.commentInitialsText}>
                          {item.authorName.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                  <View style={styles.commentBody}>
                    <TouchableOpacity
                      style={styles.commentUserRow}
                      onPress={() => {
                        setViewingProfileUser({
                          id: item.authorId,
                          name: item.authorName,
                          username: item.authorUsername,
                          role: item.authorRole,
                          avatar: item.authorAvatar,
                          title: item.authorTitle,
                          village: 'Chinnalapatti',
                        });
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.commentAuthorName}>{item.authorName}</Text>
                      {isItemAdmin ? (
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
                      <RelativeTimeText style={styles.commentTime} timestamp={item.createdAt} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      onLongPress={() => handleDeleteComment(item)}
                      delayLongPress={500}
                      activeOpacity={0.75}
                      disabled={!isAdmin && item.authorId !== currentUser?.id}
                    >
                      <Text style={styles.commentText}>{item.content}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyComments}>
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={36}
                  color={VillageTheme.colors.textMuted}
                />
                <Text style={styles.emptyTitle}>No comments yet</Text>
                <Text style={styles.emptySub}>
                  Be the first to share your thoughts or updates on this post!
                </Text>
              </View>
            }
          />

          {/* Input Bar */}
          <View style={styles.inputContainer}>
            {currentUser?.avatar?.trim() ? (
              <Image source={{ uri: currentUser.avatar }} style={styles.myAvatar} />
            ) : (
              <View style={[styles.myAvatar, styles.commentInitialsAvatar]}>
                <Text style={styles.myAvatarInitial}>
                  {currentUser?.name.charAt(0).toUpperCase() || 'V'}
                </Text>
              </View>
            )}
            <TextInput
              style={styles.commentInput}
              placeholder={`Comment as ${currentUser?.name || 'villager'}...`}
              placeholderTextColor="#9CA3AF"
              value={commentText}
              onChangeText={setCommentText}
              multiline
              maxLength={300}
            />
            <TouchableOpacity
              style={[
                styles.sendBtn,
                !commentText.trim() && styles.sendBtnDisabled,
              ]}
              onPress={handleSendComment}
              disabled={!commentText.trim()}
              activeOpacity={0.8}
            >
              <Ionicons
                name="send"
                size={16}
                color={commentText.trim() ? '#FFFFFF' : '#9CA3AF'}
              />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: VillageTheme.colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '75%',
    display: 'flex',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: VillageTheme.colors.borderLight,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  commentIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: VillageTheme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: VillageTheme.colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 11.5,
    color: VillageTheme.colors.textMuted,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    justifyContent: 'center',
    alignItems: 'center',
  },
  postSnippet: {
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: VillageTheme.colors.borderLight,
  },
  snippetTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: VillageTheme.colors.textPrimary,
  },
  snippetAuthor: {
    fontSize: 10.5,
    color: VillageTheme.colors.textMuted,
    marginTop: 1,
  },
  errorNotice: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  errorNoticeText: {
    color: '#DC2626',
    fontSize: 11.5,
    fontWeight: '600',
  },
  commentsList: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexGrow: 1,
  },
  commentItem: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  commentAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  commentInitialsAvatar: {
    backgroundColor: VillageTheme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  commentInitialsText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  commentBody: {
    flex: 1,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: VillageTheme.colors.borderLight,
  },
  commentUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 3,
  },
  commentAuthorName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: VillageTheme.colors.textPrimary,
  },
  adminMiniBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    gap: 2,
  },
  adminMiniText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#92400E',
  },
  userMiniBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    gap: 2,
  },
  userMiniText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#0369A1',
  },
  commentTime: {
    fontSize: 10,
    color: VillageTheme.colors.textMuted,
    marginLeft: 'auto',
  },
  commentText: {
    fontSize: 13,
    color: VillageTheme.colors.textSecondary,
    lineHeight: 18,
  },
  emptyComments: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: VillageTheme.colors.textPrimary,
    marginTop: 8,
  },
  emptySub: {
    fontSize: 12,
    color: VillageTheme.colors.textMuted,
    textAlign: 'center',
    marginTop: 3,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
    borderTopWidth: 1,
    borderTopColor: VillageTheme.colors.borderLight,
    backgroundColor: VillageTheme.colors.surface,
    gap: 10,
  },
  myAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  myAvatarInitial: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 30,
  },
  commentInput: {
    flex: 1,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 13,
    color: VillageTheme.colors.textPrimary,
    maxHeight: 80,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: VillageTheme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#E5E7EB',
  },
});
