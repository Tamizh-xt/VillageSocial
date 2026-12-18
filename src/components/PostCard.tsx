import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform,
  Image,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { VillagePost, PostCategory } from '@/types';
import { VillageTheme } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { usePosts } from '@/context/PostContext';
import { RelativeTimeText } from './RelativeTimeText';

interface PostCardProps {
  post: VillagePost;
  containerStyle?: StyleProp<ViewStyle>;
}

export function PostCard({ post, containerStyle }: PostCardProps) {
  const { currentUser, isAdmin } = useAuth();
  const {
    deletePost,
    toggleLike,
    canUserDeletePost,
    setActiveCommentPost,
    votePoll,
    setViewingProfileUser,
  } = usePosts();

  // ---------- Responsive sizing (UI only) ----------
  const { width: screenWidth } = useWindowDimensions();
  const isSmall = screenWidth < 360; // small phones
  const isTablet = screenWidth >= 768; // tablets / foldables
  const avatarSize = isSmall ? 36 : isTablet ? 48 : 42;
  const rs = {
    card: {
      padding: isSmall ? 12 : isTablet ? 20 : 16,
      marginHorizontal: isSmall ? 10 : 16,
      ...(isTablet
        ? { width: '100%' as const, maxWidth: 680, alignSelf: 'center' as const }
        : null),
    },
    avatar: {
      width: avatarSize,
      height: avatarSize,
      borderRadius: avatarSize / 2,
    },
    authorName: { fontSize: isSmall ? 13 : isTablet ? 15 : 14 },
    subMeta: { fontSize: isSmall ? 10 : 11 },
    title: {
      fontSize: isSmall ? 15 : isTablet ? 18 : 16,
      lineHeight: isSmall ? 21 : isTablet ? 25 : 22,
    },
    content: {
      fontSize: isSmall ? 13 : isTablet ? 15 : 13.5,
      lineHeight: isSmall ? 19 : isTablet ? 23 : 20,
    },
    multiImageItem: {
      width: Math.min(isTablet ? 300 : 220, Math.round(screenWidth * 0.6)),
    },
    pollOptionTitle: { fontSize: isSmall ? 12 : 13 },
  };
  // -------------------------------------------------

  const isLiked = currentUser ? post.likedBy.includes(currentUser.id) : false;
  const canDelete = canUserDeletePost(post, currentUser);

  const handleDelete = () => {
    const confirmMessage = isAdmin
      ? `As Panchayat Admin, delete this post by "${post.authorName}"?`
      : 'Are you sure you want to delete your post?';

    if (Platform.OS === 'web') {
      if (window.confirm(confirmMessage)) {
        deletePost(post.id);
      }
    } else {
      Alert.alert('Delete Post', confirmMessage, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deletePost(post.id),
        },
      ]);
    }
  };

  const getCategoryMeta = (cat: PostCategory) => {
    switch (cat) {
      case 'announcement':
        return {
          label: 'Announcement',
          icon: 'megaphone',
          colors: VillageTheme.colors.announcement,
        };
      case 'news':
        return {
          label: 'Village News',
          icon: 'newspaper',
          colors: VillageTheme.colors.news,
        };
      case 'issues':
        return {
          label: 'Public Issue',
          icon: 'alert-circle',
          colors: VillageTheme.colors.issues,
        };
      case 'festivals':
        return {
          label: 'Festival & Events',
          icon: 'sparkles',
          colors: VillageTheme.colors.festivals,
        };
    }
  };

  const categoryMeta = getCategoryMeta(post.category);
  const hasAvatar = post.authorAvatar && post.authorAvatar.trim().length > 0;

  return (
    <View
      style={[
        styles.card,
        rs.card,
        post.postType === 'important' && styles.cardImportant,
        post.postType === 'poll' && styles.cardPoll,
        containerStyle,
      ]}
    >
      {/* Important Post Top Banner */}
      {post.postType === 'important' && (
        <View style={styles.importantBanner}>
          <Ionicons name="sparkles" size={13} color="#B45309" />
          <Text style={styles.importantBannerText}>⭐ IMPORTANT ANNOUNCEMENT</Text>
        </View>
      )}

      {/* Header: Author & Category */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.authorRow}
          onPress={() => {
            setViewingProfileUser({
              id: post.authorId,
              name: post.authorName,
              username: post.authorUsername,
              role: post.authorRole,
              avatar: post.authorAvatar,
              title: post.authorTitle,
              village: post.village,
              ward: post.location,
            });
          }}
          activeOpacity={0.7}
        >
          {hasAvatar ? (
            <Image
              source={{ uri: post.authorAvatar }}
              style={[styles.avatar, rs.avatar]}
              defaultSource={require('@/assets/images/icon.png')}
            />
          ) : (
            <View style={[styles.authorInitialsAvatar, rs.avatar]}>
              <Text style={styles.authorInitialsText}>
                {post.authorName.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
          <View style={styles.authorInfo}>
            <View style={styles.nameAndBadge}>
              <Text style={[styles.authorName, rs.authorName]} numberOfLines={1}>
                {post.authorName}
              </Text>
              {post.authorRole === 'admin' ? (
                <View style={styles.adminBadge}>
                  <Ionicons name="shield-checkmark" size={11} color="#92400E" />
                </View>
              ) : (
                <View style={styles.userBadge}>
                  <Ionicons name="person" size={10} color="#0369A1" />
                </View>
              )}
            </View>
            <View style={styles.subMetaRow}>
              <Text style={[styles.subMeta, styles.subMetaTitle, rs.subMeta]} numberOfLines={1}>{post.authorTitle} • </Text>
              <RelativeTimeText style={[styles.subMeta, rs.subMeta]} timestamp={post.createdAt} />
            </View>
          </View>
        </TouchableOpacity>

        {/* Badges: Poll + Category */}
        <View style={styles.pillRow}>
          {post.postType === 'poll' && (
            <View style={styles.pollPill}>
              <Ionicons name="stats-chart" size={11} color="#4F46E5" style={{ marginRight: 3 }} />
              <Text style={styles.pollPillText}>Poll</Text>
            </View>
          )}

          <View
            style={[
              styles.categoryPill,
              {
                backgroundColor: categoryMeta.colors.bg,
                borderColor: categoryMeta.colors.border,
              },
            ]}
          >
            <Ionicons
              name={categoryMeta.icon as any}
              size={12}
              color={categoryMeta.colors.text}
              style={{ marginRight: 4 }}
            />
            <Text
              style={[styles.categoryText, { color: categoryMeta.colors.text }]}
              numberOfLines={1}
            >
              {categoryMeta.label}
            </Text>
          </View>
        </View>
      </View>

      {/* Title */}
      <Text style={[styles.title, rs.title, post.postType === 'important' && styles.titleImportant]}>
        {post.title}
      </Text>

      {/* Content */}
      <Text style={[styles.content, rs.content]}>{post.content}</Text>

      {/* Attached Photos */}
      {post.images && post.images.length > 0 && (
        <View style={styles.imagesContainer}>
          {post.images.length === 1 ? (
            <Image
              source={{ uri: post.images[0] }}
              style={styles.singleImage}
              resizeMode="cover"
            />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.multiImagesScroll}>
              {post.images.map((imgUri, index) => (
                <Image
                  key={index}
                  source={{ uri: imgUri }}
                  style={[styles.multiImageItem, rs.multiImageItem]}
                  resizeMode="cover"
                />
              ))}
            </ScrollView>
          )}
        </View>
      )}

      {/* Community Poll Voting Box */}
      {post.postType === 'poll' && post.pollOptions && post.pollOptions.length > 0 && (
        <View style={styles.pollContainer}>
          <View style={styles.pollCardHeader}>
            <View style={styles.pollCardTitleRow}>
              <Ionicons name="podium-outline" size={15} color="#4F46E5" />
              <Text style={styles.pollCardTitle}>VILLAGE POLL</Text>
            </View>
            <Text style={styles.pollCardSubtitle}>
              {(() => {
                const totalVotes = post.pollOptions.reduce((acc, opt) => acc + opt.votesCount, 0);
                return `${totalVotes} ${totalVotes === 1 ? 'vote' : 'votes'} total`;
              })()}
            </Text>
          </View>

          <View style={styles.pollOptionsContainer}>
            {(() => {
              const totalVotes = post.pollOptions.reduce((acc, opt) => acc + opt.votesCount, 0);
              return post.pollOptions.map((opt) => {
                const hasVoted = currentUser ? opt.voterIds.includes(currentUser.id) : false;
                const percentage = totalVotes > 0 ? Math.round((opt.votesCount / totalVotes) * 100) : 0;

                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[
                      styles.pollOptionBox,
                      hasVoted && styles.pollOptionBoxVoted,
                    ]}
                    onPress={() => votePoll(post.id, opt.id)}
                    activeOpacity={0.75}
                  >
                    {/* Fill bar */}
                    <View
                      style={[
                        styles.pollFillBar,
                        { width: `${percentage}%` },
                        hasVoted ? styles.pollFillBarVoted : styles.pollFillBarDefault,
                      ]}
                    />

                    {/* Option Text & Vote stats */}
                    <View style={styles.pollOptionTextRow}>
                      <View style={styles.pollOptionLeft}>
                        <Ionicons
                          name={hasVoted ? 'checkbox' : 'square-outline'}
                          size={16}
                          color={hasVoted ? '#4F46E5' : '#64748B'}
                        />
                        <Text
                          style={[
                            styles.pollOptionTitle,
                            rs.pollOptionTitle,
                            hasVoted && styles.pollOptionTitleVoted,
                          ]}
                          numberOfLines={2}
                        >
                          {opt.text}
                        </Text>
                      </View>

                      <View style={styles.pollOptionRight}>
                        <Text
                          style={[
                            styles.pollVoteCount,
                            hasVoted && styles.pollVoteCountVoted,
                          ]}
                        >
                          {opt.votesCount} ({percentage}%)
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              });
            })()}
          </View>
          <Text style={styles.pollHelpText}>Tap an option to vote or change your choice</Text>
        </View>
      )}

      {/* Special Category Badges (Issue Status or Festival Date) */}
      <View style={styles.metaRow}>
        {post.category === 'issues' && post.status && (
          <View
            style={[
              styles.statusBadge,
              post.status === 'open' && styles.statusOpen,
              post.status === 'in-progress' && styles.statusInProgress,
              post.status === 'resolved' && styles.statusResolved,
            ]}
          >
            <Ionicons
              name={
                post.status === 'resolved'
                  ? 'checkmark-circle'
                  : post.status === 'in-progress'
                  ? 'time'
                  : 'alert-circle'
              }
              size={12}
              color={
                post.status === 'resolved'
                  ? '#065F46'
                  : post.status === 'in-progress'
                  ? '#92400E'
                  : '#991B1B'
              }
            />
            <Text
              style={[
                styles.statusText,
                post.status === 'resolved' && { color: '#065F46' },
                post.status === 'in-progress' && { color: '#92400E' },
                post.status === 'open' && { color: '#991B1B' },
              ]}
            >
              Status: {post.status.toUpperCase()}
            </Text>
          </View>
        )}

        {post.category === 'festivals' && post.eventDate && (
          <View style={styles.festivalDateBadge}>
            <Ionicons name="calendar-outline" size={12} color="#6B21A8" />
            <Text style={styles.festivalDateText}>{post.eventDate}</Text>
          </View>
        )}

        {/* Location tag */}
        <View style={styles.locationTag}>
          <Ionicons
            name="location-sharp"
            size={12}
            color={VillageTheme.colors.primary}
          />
          <Text style={styles.locationText} numberOfLines={1}>
            {post.location}
          </Text>
        </View>
      </View>

      {/* Action Footer */}
      <View style={styles.footer}>
        <View style={styles.interactionGroup}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => toggleLike(post.id)}
            activeOpacity={0.7}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
          >
            <Ionicons
              name={isLiked ? 'heart' : 'heart-outline'}
              size={18}
              color={isLiked ? '#E11D48' : VillageTheme.colors.textMuted}
            />
            <Text
              style={[
                styles.actionCount,
                isLiked && { color: '#E11D48', fontWeight: '700' },
              ]}
            >
              {post.likesCount}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => setActiveCommentPost(post)}
            activeOpacity={0.7}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
          >
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={17}
              color={VillageTheme.colors.primary}
            />
            <Text style={[styles.actionCount, { color: VillageTheme.colors.primary, fontWeight: '700' }]}>
              {post.commentsCount}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Role-based Delete Button */}
        {canDelete && (
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={handleDelete}
            activeOpacity={0.7}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
          >
            <Ionicons name="trash-outline" size={15} color="#DC2626" />
            <Text style={styles.deleteButtonText}>
              {isAdmin && post.authorId !== currentUser?.id
                ? 'Admin Delete'
                : 'Delete'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: VillageTheme.colors.surface,
    borderRadius: VillageTheme.borderRadius.lg,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: VillageTheme.colors.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap', // pills drop under the author on very narrow screens
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 8,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 160,
    minWidth: 0,
    minHeight: 44,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    flexShrink: 0,
  },
  authorInitialsAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: VillageTheme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    flexShrink: 0,
  },
  authorInitialsText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  authorInfo: {
    marginLeft: 10,
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  nameAndBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
    flexShrink: 1,
  },
  authorName: {
    fontSize: 14,
    fontWeight: '700',
    color: VillageTheme.colors.textPrimary,
    flexShrink: 1,
  },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: VillageTheme.colors.adminBadge.bg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: VillageTheme.colors.adminBadge.border,
    gap: 3,
    flexShrink: 0,
  },
  adminBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: VillageTheme.colors.adminBadge.text,
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: VillageTheme.colors.userBadge.bg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: VillageTheme.colors.userBadge.border,
    gap: 3,
    flexShrink: 0,
  },
  userBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: VillageTheme.colors.userBadge.text,
  },
  subMeta: {
    fontSize: 11,
    color: VillageTheme.colors.textMuted,
    marginTop: 2,
  },
  subMetaTitle: {
    flexShrink: 1,
  },
  subMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    flexShrink: 1,
    marginLeft: 4,
    marginTop: 4,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: VillageTheme.colors.textPrimary,
    lineHeight: 22,
    marginBottom: 6,
    flexShrink: 1,
  },
  content: {
    fontSize: 13.5,
    color: VillageTheme.colors.textSecondary,
    lineHeight: 20,
    marginBottom: 10,
    flexShrink: 1,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusOpen: {
    backgroundColor: '#FEF2F2',
  },
  statusInProgress: {
    backgroundColor: '#FEF3C7',
  },
  statusResolved: {
    backgroundColor: '#ECFDF5',
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  festivalDateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FAF5FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    maxWidth: '100%',
  },
  festivalDateText: {
    fontSize: 11,
    color: '#6B21A8',
    fontWeight: '600',
    flexShrink: 1,
  },
  locationTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    maxWidth: '100%',
    flexShrink: 1,
  },
  locationText: {
    fontSize: 11,
    color: VillageTheme.colors.textSecondary,
    fontWeight: '500',
    flexShrink: 1,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: VillageTheme.colors.borderLight,
  },
  interactionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  actionCount: {
    fontSize: 12,
    fontWeight: '600',
    color: VillageTheme.colors.textMuted,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: '#FEF2F2',
  },
  deleteButtonText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626',
  },
  cardImportant: {
    borderColor: '#F59E0B',
    borderWidth: 1.5,
    backgroundColor: '#FFFDF5',
    shadowColor: '#F59E0B',
    shadowOpacity: 0.12,
  },
  cardPoll: {
    borderColor: '#C7D2FE',
    borderWidth: 1.2,
    backgroundColor: '#FAF9FF',
  },
  importantBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 10,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  importantBannerText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#92400E',
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  titleImportant: {
    color: '#78350F',
    fontWeight: '800',
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flexShrink: 1,
    maxWidth: '100%',
    marginLeft: 4,
  },
  pollPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 12,
  },
  pollPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#4F46E5',
  },
  imagesContainer: {
    marginBottom: 12,
    borderRadius: 12,
    overflow: 'hidden',
    width: '100%',
  },
  singleImage: {
    width: '100%',
    aspectRatio: 16 / 9, // scales with screen width instead of fixed 200px
    maxHeight: 360,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  multiImagesScroll: {
    flexDirection: 'row',
  },
  multiImageItem: {
    width: 220,
    aspectRatio: 4 / 3,
    borderRadius: 12,
    marginRight: 8,
    backgroundColor: '#F1F5F9',
  },
  pollContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    marginBottom: 12,
  },
  pollCardHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
    marginBottom: 10,
  },
  pollCardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pollCardTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4F46E5',
    letterSpacing: 0.5,
  },
  pollCardSubtitle: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  pollOptionsContainer: {
    gap: 8,
  },
  pollOptionBox: {
    position: 'relative',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    minHeight: 44, // comfortable tap target
    justifyContent: 'center',
  },
  pollOptionBoxVoted: {
    borderColor: '#818CF8',
    borderWidth: 1.5,
  },
  pollFillBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
  },
  pollFillBarDefault: {
    backgroundColor: '#E2E8F0',
  },
  pollFillBarVoted: {
    backgroundColor: '#C7D2FE',
  },
  pollOptionTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    zIndex: 1,
  },
  pollOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  pollOptionTitle: {
    fontSize: 13,
    color: '#1E293B',
    fontWeight: '600',
    flexShrink: 1,
  },
  pollOptionTitleVoted: {
    color: '#312E81',
    fontWeight: '700',
  },
  pollOptionRight: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  pollVoteCount: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '600',
  },
  pollVoteCountVoted: {
    color: '#4338CA',
    fontWeight: '700',
  },
  pollHelpText: {
    fontSize: 10.5,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 8,
    fontStyle: 'italic',
  },
});