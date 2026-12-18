import React, { useEffect } from 'react';
import { View, StyleSheet, ActivityIndicator, BackHandler } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { usePosts } from '@/context/PostContext';
import { HomeScreen } from '@/components/HomeScreen';
import { MapScreen } from '@/components/MapScreen';
import { MessagesScreen } from '@/components/MessagesScreen';
import { ProfileScreen } from '@/components/ProfileScreen';
import { LoginScreen } from '@/components/LoginScreen';
import { BottomNav } from '@/components/BottomNav';
import { CreatePostModal } from '@/components/CreatePostModal';
import { CommentsModal } from '@/components/CommentsModal';
import { NotificationsScreen } from '@/components/NotificationsScreen';
import { UserProfileModal } from '@/components/UserProfileModal';
import { VillageTheme } from '@/constants/theme';

export default function AppEntry() {
  const { currentUser, isLoading } = useAuth();
  const { selectedTab, goBack } = usePosts();

  // Handle Android hardware back button for navigation between sections and closing modals
  useEffect(() => {
    const onBackPress = () => {
      // If user is not logged in, allow standard back action
      if (!currentUser) return false;
      // Navigate to previous section or close open modal/card
      return goBack();
    };

    const backHandlerSubscription = BackHandler.addEventListener(
      'hardwareBackPress',
      onBackPress
    );

    return () => backHandlerSubscription.remove();
  }, [currentUser, goBack]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={VillageTheme.colors.primary} />
      </View>
    );
  }

  // If user is not logged in, show login / account registration screen
  if (!currentUser) {
    return <LoginScreen />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        {selectedTab === 'home' && <HomeScreen />}
        {selectedTab === 'map' && <MapScreen />}
        {selectedTab === 'messages' && <MessagesScreen />}
        {selectedTab === 'profile' && <ProfileScreen />}
      </View>

      {/* Post Modal accessible from the '+' Post button in BottomNav */}
      <CreatePostModal />

      {/* Comments Modal Popup for viewing & posting comments */}
      <CommentsModal />

      {/* Notifications Modal accessible from top-right Alerts bell */}
      <NotificationsScreen />

      {/* Pop-up Card for viewing others' profile with Direct Message button */}
      <UserProfileModal />

      {/* Persistent Bottom Navigation: Home, Map, Post (+), Messages, Profile */}
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: VillageTheme.colors.background,
  },
  content: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: VillageTheme.colors.background,
  },
});
