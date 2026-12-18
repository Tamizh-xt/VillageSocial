import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Platform,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { PostCard } from './PostCard';
import { VillageLogo } from './VillageLogo';
import { VillageTheme } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { usePosts } from '@/context/PostContext';
import { FilterCategory } from '@/types';
import { supabase } from '@/lib/supabase';

export function HomeScreen() {
  const { currentUser } = useAuth();
  const {
    posts,
    refreshPosts,
    activeCategory,
    setActiveCategory,
    setIsCreateModalOpen,
    setIsNotificationsOpen,
  } = usePosts();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);

  useEffect(() => {
    if (!currentUser) {
      return;
    }
    const loadUnreadCount = async () => {
      const { count, error } = await supabase.from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', currentUser.id)
        .is('read_at', null);
      if (!error) setUnreadNotificationCount(count || 0);
    };
    void loadUnreadCount();
    const channel = supabase
      .channel(`notification-count-${currentUser.id}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'notifications', filter: `recipient_id=eq.${currentUser.id}`,
      }, () => void loadUnreadCount())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [currentUser?.id]);

  // Filter posts based on active category and search query
  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      const matchesCategory =
        activeCategory === 'all' ? true : post.category === activeCategory;
      return matchesCategory;
    });
  }, [posts, activeCategory]);

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await refreshPosts();
    } finally {
      setIsRefreshing(false);
    }
  };

  // Counts per category
  const categoryCounts = useMemo(() => {
    const counts = {
      all: posts.length,
      announcement: 0,
      news: 0,
      issues: 0,
      festivals: 0,
    };
    posts.forEach((p) => {
      if (counts[p.category] !== undefined) {
        counts[p.category]++;
      }
    });
    return counts;
  }, [posts]);

  const categories: { key: FilterCategory; label: string; icon: any }[] = [
    { key: 'all', label: 'All', icon: 'grid-outline' },
    { key: 'announcement', label: 'Announcements', icon: 'megaphone-outline' },
    { key: 'news', label: 'News', icon: 'newspaper-outline' },
    { key: 'issues', label: 'Issues', icon: 'alert-circle-outline' },
    { key: 'festivals', label: 'Festivals', icon: 'sparkles-outline' },
  ];

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      {/* Top Bar with Logo & Role Quick Switch & Alerts */}
      <View style={styles.topBar}>
        <VillageLogo size="small" showSubtitle={false} />

        <View style={styles.topRightActions}>
          {/* Top Right Alerts / Notification Bell */}
          <TouchableOpacity
            style={styles.notificationBellBtn}
            onPress={() => setIsNotificationsOpen(true)}
            activeOpacity={0.7}
          >
            <Ionicons name="notifications-outline" size={20} color={VillageTheme.colors.textPrimary} />
            {unreadNotificationCount > 0 && <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>{Math.min(unreadNotificationCount, 9)}</Text>
            </View>}
          </TouchableOpacity>
        </View>
      </View>

      {/* Village Banner */}
      <View style={styles.villageBanner}>
        <View style={styles.bannerInfo}>
          <Text style={styles.villageName}>
            🌾 {currentUser?.village || 'Chinnalapatti'}
          </Text>
          <Text style={styles.villageGreeting}>
            Welcome, <Text style={styles.highlightName}>{currentUser?.name}</Text>
          </Text>
        </View>
      </View>

      {/* Category Tabs: All, Announcement, News, Issues, Festivals */}
      <View style={styles.categoriesWrapper}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={categories}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.categoryTabsList}
          renderItem={({ item }) => {
            const isSelected = activeCategory === item.key;
            const count = categoryCounts[item.key] || 0;

            return (
              <TouchableOpacity
                style={[
                  styles.categoryTab,
                  isSelected && styles.categoryTabSelected,
                ]}
                onPress={() => setActiveCategory(item.key)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={item.icon}
                  size={14}
                  color={
                    isSelected ? '#FFFFFF' : VillageTheme.colors.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.categoryTabLabel,
                    isSelected && styles.categoryTabLabelSelected,
                  ]}
                >
                  {item.label}
                </Text>
                <View
                  style={[
                    styles.countPill,
                    isSelected && styles.countPillSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.countPillText,
                      isSelected && styles.countPillTextSelected,
                    ]}
                  >
                    {count}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* Quick Role Hint */}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeContainer}>
      <FlatList
        data={filteredPosts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <PostCard post={item} />}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons
              name="newspaper-outline"
              size={48}
              color={VillageTheme.colors.textMuted}
            />
            <Text style={styles.emptyTitle}>No posts found</Text>
            <Text style={styles.emptySubtitle}>
              There are no posts under this section yet.
            </Text>
            <TouchableOpacity
              style={styles.emptyPostButton}
              onPress={() => setIsCreateModalOpen(true)}
            >
              <Text style={styles.emptyPostButtonText}>+ Create Post</Text>
            </TouchableOpacity>
          </View>
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={[VillageTheme.colors.primary]}
            tintColor={VillageTheme.colors.primary}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: VillageTheme.colors.background,
  },
  listContent: {
    paddingBottom: 80,
  },
  headerContainer: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? 10 : 8,
    paddingBottom: 12,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  roleSwitchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
  },
  roleSwitchAdmin: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  roleSwitchUser: {
    backgroundColor: '#E0F2FE',
    borderColor: '#BAE6FD',
  },
  roleSwitchText: {
    fontSize: 12,
    fontWeight: '700',
  },
  notificationBellBtn: {
    position: 'relative',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: '#EF4444',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  bellBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    lineHeight: 11,
  },
  villageBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: VillageTheme.colors.primary,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    shadowColor: VillageTheme.colors.primaryDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  bannerInfo: {
    flex: 1,
  },
  villageName: {
    fontSize: 12,
    color: '#86EFAC',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  villageGreeting: {
    fontSize: 15,
    color: '#FFFFFF',
    fontWeight: '600',
    marginTop: 2,
  },
  highlightName: {
    fontWeight: '800',
  },
  bannerCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  bannerCreateText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: VillageTheme.colors.surface,
    borderWidth: 1,
    borderColor: VillageTheme.colors.borderLight,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: VillageTheme.colors.textPrimary,
  },
  categoriesWrapper: {
    marginHorizontal: -16,
    marginBottom: 10,
  },
  categoryTabsList: {
    paddingHorizontal: 16,
    gap: 8,
  },
  categoryTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: VillageTheme.colors.surface,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
  },
  categoryTabSelected: {
    backgroundColor: VillageTheme.colors.primary,
    borderColor: VillageTheme.colors.primary,
  },
  categoryTabLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: VillageTheme.colors.textSecondary,
  },
  categoryTabLabelSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  countPill: {
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  countPillSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  countPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: VillageTheme.colors.textSecondary,
  },
  countPillTextSelected: {
    color: '#FFFFFF',
  },
  permissionNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 4,
  },
  permissionNoticeText: {
    fontSize: 11,
    color: VillageTheme.colors.textSecondary,
    flex: 1,
    lineHeight: 15,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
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
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  emptyPostButton: {
    backgroundColor: VillageTheme.colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  emptyPostButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
});
