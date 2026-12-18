import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Modal,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { VillageTheme } from '@/constants/theme';
import { usePosts } from '@/context/PostContext';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { RelativeTimeText } from './RelativeTimeText';

function notificationCategory(type: string) {
  switch (type) {
    case 'announcement': return 'Announcement';
    case 'news': return 'Village News';
    case 'issue': return 'Issue';
    case 'poll': return 'Poll';
    case 'festival': return 'Festival';
    case 'message': return 'Message';
    default: return 'Community';
  }
}

interface AppNotification {
  id: string;
  type: 'announcement' | 'news' | 'issue' | 'poll' | 'festival' | 'comment' | 'like' | 'message';
  title: string;
  message: string;
  time: string;
  isRead: boolean;
  category: string;
  author: string;
}

export function NotificationsScreen() {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread' | 'official'>('all');
  const [isClearing, setIsClearing] = useState(false);
  const { isNotificationsOpen, setIsNotificationsOpen, setSelectedTab } = usePosts();
  const { currentUser } = useAuth();

  useEffect(() => {
    if (!currentUser) {
      return;
    }
    const loadNotifications = async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select('id, type, title, message, created_at, read_at, actor:profiles!notifications_actor_id_fkey(full_name)')
        .eq('recipient_id', currentUser.id)
        .order('created_at', { ascending: false });
      if (error) {
        console.error('Failed to load notifications:', error.message);
        return;
      }
      setNotifications((data || []).map((row: any) => ({
        id: row.id,
        type: row.type,
        title: row.title,
        message: row.message,
        time: row.created_at,
        isRead: Boolean(row.read_at),
        category: notificationCategory(row.type),
        author: row.actor?.full_name || 'Village Community',
      })));
    };
    void loadNotifications();
    const channel = supabase
      .channel(`notifications-${currentUser.id}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'notifications', filter: `recipient_id=eq.${currentUser.id}`,
      }, () => void loadNotifications())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [currentUser?.id]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markAllAsRead = async () => {
    if (!currentUser) return;
    const { error } = await supabase.from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('recipient_id', currentUser.id)
      .is('read_at', null);
    if (error) console.error('Failed to mark notifications read:', error.message);
  };

  const toggleReadStatus = async (notification: AppNotification) => {
    const { error } = await supabase.from('notifications')
      .update({ read_at: notification.isRead ? null : new Date().toISOString() })
      .eq('id', notification.id);
    if (error) console.error('Failed to update notification:', error.message);
  };

  const deleteNotification = async (id: string) => {
    const { error } = await supabase.from('notifications').delete().eq('id', id);
    if (error) console.error('Failed to delete notification:', error.message);
  };

  const clearNotifications = async () => {
    if (!currentUser || isClearing) return;
    setIsClearing(true);
    const { error } = await supabase.from('notifications')
      .delete()
      .eq('recipient_id', currentUser.id);
    setIsClearing(false);
    if (error) {
      Alert.alert('Could not clear notifications', error.message);
      return;
    }
    setNotifications([]);
  };

  const confirmClearNotifications = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Delete all your notifications?')) void clearNotifications();
      return;
    }
    Alert.alert('Clear notifications?', 'All your notifications will be deleted.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear all', style: 'destructive', onPress: () => void clearNotifications() },
    ]);
  };

  const filteredNotifications = notifications.filter((n) => {
    if (filter === 'unread') return !n.isRead;
    if (filter === 'official') return n.type === 'announcement' || n.type === 'news' || n.type === 'issue';
    return true;
  });

  const getTypeMeta = (type: AppNotification['type']) => {
    switch (type) {
      case 'announcement':
        return {
          icon: 'megaphone',
          color: '#DC2626',
          bg: '#FEE2E2',
          badgeText: 'Announcement',
        };
      case 'news':
        return { icon: 'newspaper', color: '#0369A1', bg: '#E0F2FE', badgeText: 'Village News' };
      case 'poll':
        return {
          icon: 'stats-chart',
          color: '#4F46E5',
          bg: '#EEF2FF',
          badgeText: 'Poll Vote',
        };
      case 'issue':
        return {
          icon: 'alert-circle',
          color: '#D97706',
          bg: '#FEF3C7',
          badgeText: 'Issue Update',
        };
      case 'festival':
        return {
          icon: 'sparkles',
          color: '#9333EA',
          bg: '#FAF5FF',
          badgeText: 'Festival',
        };
      case 'comment':
        return {
          icon: 'chatbubble',
          color: '#1E6F3D',
          bg: '#E8F5E9',
          badgeText: 'Community',
        };
      case 'like':
        return { icon: 'heart', color: '#DC2626', bg: '#FEE2E2', badgeText: 'Like' };
      case 'message':
        return { icon: 'chatbubbles', color: '#1E6F3D', bg: '#E8F5E9', badgeText: 'Message' };
    }
  };

  return (
    <Modal
      visible={isNotificationsOpen}
      animationType="slide"
      onRequestClose={() => setIsNotificationsOpen(false)}
    >
      <View style={styles.container}>
        {/* Top Header */}
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <View>
              <View style={styles.titleWithBadge}>
                <Text style={styles.headerTitle}>Notifications</Text>
                {unreadCount > 0 && (
                  <View style={styles.unreadCounterBadge}>
                    <Text style={styles.unreadCounterText}>{unreadCount} new</Text>
                  </View>
                )}
              </View>
              <Text style={styles.headerSubtitle}>
                Village alerts, poll results & updates
              </Text>
            </View>

            <View style={styles.headerActionsRight}>
              {unreadCount > 0 && (
                <TouchableOpacity
                  style={styles.markReadBtn}
                  onPress={markAllAsRead}
                  activeOpacity={0.7}
                >
                  <Ionicons name="checkmark-done" size={15} color={VillageTheme.colors.primary} />
                  <Text style={styles.markReadText}>Mark all</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setIsNotificationsOpen(false)}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={24} color={VillageTheme.colors.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Filter Pills */}
          <View style={styles.filterRow}>
            {[
              { key: 'all', label: `All (${notifications.length})` },
              { key: 'unread', label: `Unread (${unreadCount})` },
              { key: 'official', label: 'Official Alerts' },
            ].map((item) => (
              <TouchableOpacity
                key={item.key}
                style={[
                  styles.filterChip,
                  filter === item.key && styles.filterChipActive,
                ]}
                onPress={() => setFilter(item.key as any)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    filter === item.key && styles.filterChipTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {notifications.length > 0 && (
            <View style={styles.clearNotificationsRow}>
              <TouchableOpacity
                style={styles.clearNotificationsBtn}
                onPress={confirmClearNotifications}
                disabled={isClearing}
                activeOpacity={0.7}
              >
                <Ionicons name="trash-outline" size={15} color="#DC2626" />
                <Text style={styles.clearNotificationsText}>
                  {isClearing ? 'Clearing...' : 'Clear'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Notifications List */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollList}
      >
        {filteredNotifications.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="notifications-off-outline" size={48} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No Notifications</Text>
            <Text style={styles.emptySubtitle}>
              {filter === 'unread'
                ? "You've read all your notifications!"
                : 'No alerts found in this section.'}
            </Text>
            <TouchableOpacity
              style={styles.backHomeBtn}
              onPress={() => setSelectedTab('home')}
            >
              <Text style={styles.backHomeBtnText}>Go to Home Feed</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredNotifications.map((notif) => {
            const meta = getTypeMeta(notif.type);
            return (
              <TouchableOpacity
                key={notif.id}
                style={[
                  styles.notifCard,
                  !notif.isRead && styles.notifCardUnread,
                ]}
                onPress={() => void toggleReadStatus(notif)}
                activeOpacity={0.8}
              >
                {/* Left Category Icon */}
                <View style={[styles.iconBox, { backgroundColor: meta.bg }]}>
                  <Ionicons name={meta.icon as any} size={20} color={meta.color} />
                </View>

                {/* Main Content */}
                <View style={styles.notifContent}>
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.badgeAndAuthor}>
                      <View style={[styles.typeBadge, { backgroundColor: meta.bg }]}>
                        <Text style={[styles.typeBadgeText, { color: meta.color }]}>
                          {meta.badgeText}
                        </Text>
                      </View>
                      <RelativeTimeText style={styles.timeText} timestamp={notif.time} />
                    </View>

                    {/* Unread indicator or delete */}
                    <View style={styles.actionIconRow}>
                      {!notif.isRead && <View style={styles.unreadDot} />}
                      <TouchableOpacity
                        onPress={() => deleteNotification(notif.id)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons name="close" size={15} color="#94A3B8" />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <Text
                    style={[
                      styles.notifTitle,
                      !notif.isRead && styles.notifTitleUnread,
                    ]}
                  >
                    {notif.title}
                  </Text>

                  <Text style={styles.notifMessage}>{notif.message}</Text>

                  <View style={styles.authorFooter}>
                    <Ionicons name="person-outline" size={12} color="#64748B" />
                    <Text style={styles.authorText}>{notif.author}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </View>
  </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: VillageTheme.colors.background,
  },
  header: {
    backgroundColor: VillageTheme.colors.surface,
    paddingTop: Platform.OS === 'ios' ? 52 : 56,
    paddingHorizontal: 16,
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
    marginBottom: 12,
  },
  titleWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: VillageTheme.colors.textPrimary,
  },
  unreadCounterBadge: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  unreadCounterText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  headerSubtitle: {
    fontSize: 12,
    color: VillageTheme.colors.textMuted,
    marginTop: 2,
  },
  headerActionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    justifyContent: 'center',
    alignItems: 'center',
  },
  markReadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: VillageTheme.colors.primaryLight,
  },
  markReadText: {
    fontSize: 12,
    color: VillageTheme.colors.primary,
    fontWeight: '700',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  clearNotificationsRow: {
    alignItems: 'flex-end',
    marginTop: -32,
  },
  clearNotificationsBtn: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
  },
  clearNotificationsText: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '700',
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
  },
  filterChipActive: {
    backgroundColor: VillageTheme.colors.primary,
    borderColor: VillageTheme.colors.primary,
  },
  filterChipText: {
    fontSize: 12,
    color: VillageTheme.colors.textSecondary,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  scrollList: {
    padding: 16,
    paddingBottom: 90,
  },
  notifCard: {
    flexDirection: 'row',
    backgroundColor: VillageTheme.colors.surface,
    borderRadius: 14,
    padding: 14,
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
  notifCardUnread: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    borderLeftWidth: 4,
    borderLeftColor: VillageTheme.colors.primary,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  notifContent: {
    flex: 1,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  badgeAndAuthor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  typeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  timeText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  actionIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: VillageTheme.colors.primary,
  },
  notifTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: VillageTheme.colors.textPrimary,
    marginBottom: 3,
  },
  notifTitleUnread: {
    fontWeight: '700',
    color: '#0F172A',
  },
  notifMessage: {
    fontSize: 12.5,
    color: VillageTheme.colors.textSecondary,
    lineHeight: 18,
    marginBottom: 6,
  },
  authorFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  authorText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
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
    marginTop: 4,
    textAlign: 'center',
    paddingHorizontal: 30,
  },
  backHomeBtn: {
    marginTop: 20,
    backgroundColor: VillageTheme.colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  backHomeBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
