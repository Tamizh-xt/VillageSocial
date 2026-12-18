import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VillageTheme } from '@/constants/theme';
import { usePosts } from '@/context/PostContext';
import { NavigationTab } from '@/types';

export function BottomNav() {
  const insets = useSafeAreaInsets();
  const { selectedTab, setSelectedTab, setIsCreateModalOpen } = usePosts();

  const handleTabPress = (tab: NavigationTab) => {
    setSelectedTab(tab);
  };

  const handlePostPress = () => {
    setIsCreateModalOpen(true);
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingBottom: Math.max(insets.bottom, 12),
        },
      ]}
    >
      {/* Home Tab */}
      <TouchableOpacity
        style={styles.tabButton}
        onPress={() => handleTabPress('home')}
        activeOpacity={0.7}
      >
        <Ionicons
          name={selectedTab === 'home' ? 'home' : 'home-outline'}
          size={24}
          color={selectedTab === 'home' ? VillageTheme.colors.primary : VillageTheme.colors.textMuted}
        />
        <Text
          style={[
            styles.tabLabel,
            selectedTab === 'home' && styles.tabLabelActive,
          ]}
        >
          Home
        </Text>
      </TouchableOpacity>

      {/* Map Tab */}
      <TouchableOpacity
        style={styles.tabButton}
        onPress={() => handleTabPress('map')}
        activeOpacity={0.7}
      >
        <Ionicons
          name={selectedTab === 'map' ? 'map' : 'map-outline'}
          size={24}
          color={selectedTab === 'map' ? VillageTheme.colors.primary : VillageTheme.colors.textMuted}
        />
        <Text
          style={[
            styles.tabLabel,
            selectedTab === 'map' && styles.tabLabelActive,
          ]}
        >
          Village Map
        </Text>
      </TouchableOpacity>

      {/* Center Post Button */}
      <View style={styles.postButtonWrapper}>
        <TouchableOpacity
          style={styles.postButton}
          onPress={handlePostPress}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={32} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.postLabel}>Post</Text>
      </View>

      {/* Messages Tab */}
      <TouchableOpacity
        style={styles.tabButton}
        onPress={() => handleTabPress('messages')}
        activeOpacity={0.7}
      >
        <View style={styles.iconWithBadgeWrapper}>
          <Ionicons
            name={selectedTab === 'messages' ? 'chatbubbles' : 'chatbubbles-outline'}
            size={24}
            color={selectedTab === 'messages' ? VillageTheme.colors.primary : VillageTheme.colors.textMuted}
          />
        </View>
        <Text
          style={[
            styles.tabLabel,
            selectedTab === 'messages' && styles.tabLabelActive,
          ]}
        >
          Messages
        </Text>
      </TouchableOpacity>

      {/* Profile Tab */}
      <TouchableOpacity
        style={styles.tabButton}
        onPress={() => handleTabPress('profile')}
        activeOpacity={0.7}
      >
        <Ionicons
          name={selectedTab === 'profile' ? 'person' : 'person-outline'}
          size={24}
          color={selectedTab === 'profile' ? VillageTheme.colors.primary : VillageTheme.colors.textMuted}
        />
        <Text
          style={[
            styles.tabLabel,
            selectedTab === 'profile' && styles.tabLabelActive,
          ]}
        >
          Profile
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: VillageTheme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: VillageTheme.colors.borderLight,
    paddingTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 10,
    zIndex: 100,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: VillageTheme.colors.textMuted,
    marginTop: 3,
  },
  tabLabelActive: {
    color: VillageTheme.colors.primary,
    fontWeight: '700',
  },
  postButtonWrapper: {
    flex: 1,
    alignItems: 'center',
    marginTop: -20,
  },
  postButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: VillageTheme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: VillageTheme.colors.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  postLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: VillageTheme.colors.primary,
    marginTop: 2,
  },
  iconWithBadgeWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadge: {
    position: 'absolute',
    top: -3,
    right: -7,
    backgroundColor: '#EF4444',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  tabBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    lineHeight: 11,
  },
});
