import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { VillageTheme } from '@/constants/theme';
import { usePosts } from '@/context/PostContext';
import { useAuth } from '@/context/AuthContext';

export function UserProfileModal() {
  const { currentUser } = useAuth();
  const {
    viewingProfileUser,
    setViewingProfileUser,
    openChatWithUser,
    setSelectedTab,
    posts,
  } = usePosts();

  if (!viewingProfileUser) return null;

  const isSelf = currentUser?.id === viewingProfileUser.id || (currentUser?.username && viewingProfileUser.username && currentUser.username.toLowerCase() === viewingProfileUser.username.toLowerCase());
  const userPostsCount = posts.filter((p) => p.authorId === viewingProfileUser.id || (viewingProfileUser.username && p.authorUsername === viewingProfileUser.username)).length;
  const hasAvatar = viewingProfileUser.avatar && viewingProfileUser.avatar.trim().length > 0;

  const handleMessagePress = () => {
    openChatWithUser(viewingProfileUser);
  };

  const handleGoToMyProfile = () => {
    setViewingProfileUser(null);
    setSelectedTab('profile');
  };

  return (
    <Modal
      visible={true}
      transparent={true}
      animationType="fade"
      onRequestClose={() => setViewingProfileUser(null)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.cardContainer}>
          {/* Top Banner Background */}
          <View
            style={[
              styles.topBanner,
              viewingProfileUser.role === 'admin'
                ? styles.topBannerAdmin
                : styles.topBannerUser,
            ]}
          >
            {/* Close Button */}
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setViewingProfileUser(null)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={20} color="#1E293B" />
            </TouchableOpacity>
          </View>

          {/* Avatar floating over banner */}
          <View style={styles.avatarWrapper}>
            {hasAvatar ? (
              <Image source={{ uri: viewingProfileUser.avatar }} style={styles.avatar} />
            ) : (
              <View style={styles.initialsAvatar}>
                <Text style={styles.initialsText}>
                  {viewingProfileUser.name.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
          </View>

          {/* User Details */}
          <View style={styles.detailsContainer}>
            <Text style={styles.userName}>{viewingProfileUser.name}</Text>
            {viewingProfileUser.username && (
              <Text style={styles.userHandle}>@{viewingProfileUser.username}</Text>
            )}
            <Text style={styles.userTitle}>{viewingProfileUser.title || (viewingProfileUser.role === 'admin' ? 'Panchayat Council Admin' : 'Resident Villager')}</Text>

            {/* Badges Row */}
            <View style={styles.badgeRow}>
              {viewingProfileUser.role === 'admin' ? (
                <View style={styles.adminBadge}>
                  <Ionicons name="shield-checkmark" size={13} color="#92400E" />
                  <Text style={styles.adminBadgeText}>Panchayat Admin</Text>
                </View>
              ) : (
                <View style={styles.userBadge}>
                  <Ionicons name="person" size={13} color="#0369A1" />
                  <Text style={styles.userBadgeText}>Resident Villager</Text>
                </View>
              )}

              <View style={styles.locationPill}>
                <Ionicons name="location-outline" size={13} color="#4B5563" />
                <Text style={styles.locationPillText}>
                  {viewingProfileUser.village || 'Chinnalapatti'}
                </Text>
              </View>
            </View>

            {/* Ward Info if available */}
            {viewingProfileUser.ward && (
              <View style={styles.wardRow}>
                <Ionicons name="trail-sign-outline" size={14} color="#64748B" />
                <Text style={styles.wardText}>{viewingProfileUser.ward}</Text>
              </View>
            )}

            {/* Quick Stats Grid */}
            <View style={styles.statsBox}>
              <View style={styles.statCol}>
                <Text style={styles.statNumber}>{userPostsCount}</Text>
                <Text style={styles.statLabel}>Village Posts</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCol}>
                <Text style={styles.statNumber}>
                  {viewingProfileUser.role === 'admin' ? '4 / 4' : '2 / 4'}
                </Text>
                <Text style={styles.statLabel}>Sections Active</Text>
              </View>
            </View>

            {/* Action Buttons */}
            <View style={styles.actionRow}>
              {!isSelf ? (
                <TouchableOpacity
                  style={styles.messageButton}
                  onPress={handleMessagePress}
                  activeOpacity={0.8}
                >
                  <Ionicons name="chatbubbles" size={18} color="#FFFFFF" />
                  <Text style={styles.messageButtonText}>
                    Message {viewingProfileUser.name.split(' ')[0]}
                  </Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.selfProfileButton}
                  onPress={handleGoToMyProfile}
                  activeOpacity={0.8}
                >
                  <Ionicons name="person-circle-outline" size={18} color={VillageTheme.colors.primary} />
                  <Text style={styles.selfProfileButtonText}>View My Profile</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  cardContainer: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: VillageTheme.colors.surface,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  topBanner: {
    height: 75,
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    padding: 12,
  },
  topBannerAdmin: {
    backgroundColor: '#FEF3C7',
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
  },
  topBannerUser: {
    backgroundColor: '#E0F2FE',
    borderBottomWidth: 1,
    borderBottomColor: '#BAE6FD',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarWrapper: {
    alignItems: 'center',
    marginTop: -40,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: VillageTheme.colors.surfaceSubtle,
  },
  initialsAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: VillageTheme.colors.primary,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  initialsText: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  detailsContainer: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 22,
    alignItems: 'center',
  },
  userName: {
    fontSize: 18,
    fontWeight: '800',
    color: VillageTheme.colors.textPrimary,
  },
  userHandle: {
    fontSize: 12,
    color: VillageTheme.colors.primary,
    fontWeight: '600',
    marginTop: 1,
  },
  userTitle: {
    fontSize: 12.5,
    color: VillageTheme.colors.textMuted,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  adminBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  userBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0369A1',
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  locationPillText: {
    fontSize: 11,
    color: '#4B5563',
    fontWeight: '600',
  },
  wardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
  },
  wardText: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '500',
  },
  statsBox: {
    flexDirection: 'row',
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    width: '100%',
    marginTop: 14,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 16,
    fontWeight: '800',
    color: VillageTheme.colors.textPrimary,
  },
  statLabel: {
    fontSize: 11,
    color: VillageTheme.colors.textMuted,
    marginTop: 1,
  },
  statDivider: {
    width: 1,
    backgroundColor: VillageTheme.colors.border,
    marginVertical: 4,
  },
  actionRow: {
    width: '100%',
    marginTop: 16,
  },
  messageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: VillageTheme.colors.primary,
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: VillageTheme.colors.primaryDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  messageButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  selfProfileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: VillageTheme.colors.primaryLight,
    borderWidth: 1,
    borderColor: VillageTheme.colors.primary,
    paddingVertical: 11,
    borderRadius: 12,
  },
  selfProfileButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: VillageTheme.colors.primary,
  },
});
