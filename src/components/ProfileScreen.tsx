import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
  Platform,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { VillageTheme } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { usePosts } from '@/context/PostContext';
import { PostCard } from './PostCard';
import { AICaptionModal } from './AICaptionModal';

const SAMPLE_AVATARS = [
  { label: '👨‍🌾 Farmer', uri: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80' },
  { label: '👩‍🌾 Villager', uri: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&auto=format&fit=crop&q=80' },
  { label: '👨‍💼 Council Member', uri: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200&auto=format&fit=crop&q=80' },
  { label: '👩‍🏫 Teacher / Leader', uri: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=200&auto=format&fit=crop&q=80' },
  { label: '👨‍⚕️ Health Worker', uri: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=200&auto=format&fit=crop&q=80' },
];

export function ProfileScreen() {
  const { currentUser, isAdmin, logout, updateProfile } = useAuth();
  const { posts } = usePosts();

  // Modals state
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [isUpdatingAvatar, setIsUpdatingAvatar] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isAICaptionOpen, setIsAICaptionOpen] = useState(false);

  // Edit Profile form state
  const [editName, setEditName] = useState(currentUser?.name || '');
  const [editUsername, setEditUsername] = useState(currentUser?.username || '');
  const [editEmail, setEditEmail] = useState(currentUser?.email || '');
  const [editWard, setEditWard] = useState(currentUser?.ward || '');
  const [editPhone, setEditPhone] = useState(currentUser?.phone || '');

  // Change Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);

  // Status message in modals
  const [modalError, setModalError] = useState('');
  const [modalSuccess, setModalSuccess] = useState('');

  const myPosts = posts.filter((p) => p.authorId === currentUser?.id);
  const hasAvatar = currentUser?.avatar && currentUser.avatar.trim().length > 0;

  const updateAvatar = async (avatar: string, successMessage: string, successTitle = 'Success') => {
    setIsUpdatingAvatar(true);
    let result: { success: boolean; error?: string };
    try {
      result = await updateProfile({ avatar });
    } catch (error) {
      result = {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update profile photo.',
      };
    } finally {
      setIsUpdatingAvatar(false);
    }

    if (result.success) {
      setIsPhotoModalOpen(false);
      Alert.alert(successTitle, successMessage);
    } else {
      Alert.alert('Error', result.error || 'Failed to update photo.');
    }
  };

  // Open Edit Profile
  const handleOpenEditProfile = () => {
    setEditName(currentUser?.name || '');
    setEditUsername(currentUser?.username || '');
    setEditEmail(currentUser?.email || '');
    setEditWard(currentUser?.ward || '');
    setEditPhone(currentUser?.phone || '');
    setModalError('');
    setModalSuccess('');
    setIsEditProfileOpen(true);
  };

  // Open Change Password
  const handleOpenPassword = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setModalError('');
    setModalSuccess('');
    setIsPasswordModalOpen(true);
  };

  // Pick Image from Gallery
  const handlePickFromGallery = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission Denied', 'Please allow photo gallery access to change your profile picture.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const photoUri = result.assets[0].uri;
        await updateAvatar(photoUri, 'Profile picture updated successfully!');
      }
    } catch (e) {
      console.warn('Image picker error', e);
    }
  };

  // Select Sample Avatar
  const handleSelectSample = async (url: string) => {
    await updateAvatar(url, 'Profile picture updated!');
  };

  // Remove Photo (reset to initials)
  const handleRemovePhoto = async () => {
    await updateAvatar('', 'Profile picture has been reset to default initials.', 'Photo Removed');
  };

  // Save Profile Details
  const handleSaveProfileDetails = async () => {
    setModalError('');
    setModalSuccess('');

    if (!editName.trim()) {
      setModalError('Full name cannot be empty.');
      return;
    }
    if (!editUsername.trim()) {
      setModalError('Username cannot be empty.');
      return;
    }
    if (!editEmail.trim()) {
      setModalError('Email cannot be empty.');
      return;
    }

    const res = await updateProfile({
      name: editName,
      username: editUsername,
      email: editEmail,
      ward: editWard,
      phone: editPhone,
    });

    if (res.success) {
      setModalSuccess('Profile details saved successfully!');
      setTimeout(() => {
        setIsEditProfileOpen(false);
      }, 700);
    } else {
      setModalError(res.error || 'Failed to update profile details.');
    }
  };

  // Save Password
  const handleSavePassword = async () => {
    setModalError('');
    setModalSuccess('');

    if (!currentPassword) {
      setModalError('Please enter your current password.');
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      setModalError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setModalError('New passwords do not match.');
      return;
    }

    const res = await updateProfile({
      currentPassword,
      newPassword,
    });

    if (res.success) {
      setModalSuccess('Password changed successfully!');
      setTimeout(() => {
        setIsPasswordModalOpen(false);
      }, 700);
    } else {
      setModalError(res.error || 'Failed to change password.');
    }
  };

  const handleLogout = async () => {
    await logout();
  };

  return (
    <SafeAreaView style={styles.safeContainer}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Profile Card */}
        <View style={styles.profileCard}>
          {/* Avatar with Camera Badge */}
          <View style={styles.avatarWrapper}>
            {hasAvatar ? (
              <Image source={{ uri: currentUser?.avatar }} style={styles.avatar} />
            ) : (
              <View style={styles.initialsAvatar}>
                <Text style={styles.initialsText}>
                  {currentUser?.name.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            <TouchableOpacity
              style={styles.cameraBadgeBtn}
              onPress={() => setIsPhotoModalOpen(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="camera" size={15} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <Text style={styles.userName}>{currentUser?.name}</Text>
          {currentUser?.username && (
            <Text style={styles.userUsername}>@{currentUser.username}</Text>
          )}
          <Text style={styles.userTitle}>{currentUser?.title}</Text>

          <View style={styles.badgeRow}>
            {isAdmin ? (
              <View style={styles.adminBadge}>
                <Ionicons name="shield-checkmark" size={14} color="#92400E" />
                <Text style={styles.adminBadgeText}>Panchayat Admin</Text>
              </View>
            ) : (
              <View style={styles.userBadge}>
                <Ionicons name="person" size={14} color="#0369A1" />
                <Text style={styles.userBadgeText}>Resident Villager</Text>
              </View>
            )}
            <View style={styles.villagePill}>
              <Ionicons name="location-outline" size={13} color="#4B5563" />
              <Text style={styles.villagePillText}>
                {currentUser?.village || 'Chinnalapatti'}
              </Text>
            </View>
          </View>

          {currentUser?.ward && (
            <Text style={styles.wardText}>📍 {currentUser.ward}</Text>
          )}

          {/* Edit Profile Options Buttons */}
          <View style={styles.profileOptionsRow}>
            <TouchableOpacity
              style={styles.optionPillBtn}
              onPress={handleOpenEditProfile}
              activeOpacity={0.75}
            >
              <Ionicons name="create-outline" size={15} color={VillageTheme.colors.primary} />
              <Text style={styles.optionPillText}>Edit Profile</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.optionPillBtn}
              onPress={() => setIsPhotoModalOpen(true)}
              activeOpacity={0.75}
            >
              <Ionicons name="image-outline" size={15} color={VillageTheme.colors.primary} />
              <Text style={styles.optionPillText}>Change Photo</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.optionPillBtn}
              onPress={handleOpenPassword}
              activeOpacity={0.75}
            >
              <Ionicons name="key-outline" size={15} color={VillageTheme.colors.primary} />
              <Text style={styles.optionPillText}>Password</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.optionPillBtn, styles.aiCaptionPillBtn]}
              onPress={() => setIsAICaptionOpen(true)}
              activeOpacity={0.75}
            >
              <Ionicons name="sparkles" size={15} color="#15803D" />
              <Text style={[styles.optionPillText, styles.aiCaptionPillText]}>AI Caption</Text>
            </TouchableOpacity>
          </View>

        </View>

        {/* Permission Rules Summary */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Ionicons name="shield-outline" size={18} color={VillageTheme.colors.primary} />
            <Text style={styles.sectionTitle}>Role Permissions for {isAdmin ? 'Admin' : 'Villager'}</Text>
          </View>

          <View style={styles.permissionsTable}>
            <View style={styles.permRow}>
              <Text style={styles.permSection}>📢 Official Announcements</Text>
              <Text style={[styles.permValue, isAdmin ? styles.permAllow : styles.permDeny]}>
                {isAdmin ? '✅ Post & Delete' : '🔒 Admin Only'}
              </Text>
            </View>

            <View style={styles.permRow}>
              <Text style={styles.permSection}>📰 Village News</Text>
              <Text style={[styles.permValue, isAdmin ? styles.permAllow : styles.permDeny]}>
                {isAdmin ? '✅ Post & Delete' : '🔒 Admin Only'}
              </Text>
            </View>

            <View style={styles.permRow}>
              <Text style={styles.permSection}>⚠️ Community Issues</Text>
              <Text style={[styles.permValue, styles.permAllow]}>
                {isAdmin ? '✅ Post & Delete Any' : '✅ Post & Delete Own'}
              </Text>
            </View>

            <View style={styles.permRow}>
              <Text style={styles.permSection}>🎉 Village Festivals</Text>
              <Text style={[styles.permValue, styles.permAllow]}>
                {isAdmin ? '✅ Post & Delete Any' : '✅ Post & Delete Own'}
              </Text>
            </View>

            <View style={[styles.permRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.permSection}>🗑️ Moderate / Delete Other Posts</Text>
              <Text style={[styles.permValue, isAdmin ? styles.permAllow : styles.permDeny]}>
                {isAdmin ? '✅ Full Moderation' : '❌ Not Allowed'}
              </Text>
            </View>
          </View>
        </View>

        {/* My Posts Section */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Ionicons name="newspaper-outline" size={18} color={VillageTheme.colors.primary} />
            <Text style={styles.sectionTitle}>
              My Published Posts ({myPosts.length})
            </Text>
          </View>
        </View>

        {myPosts.length > 0 ? (
          myPosts.map((post) => <PostCard key={post.id} post={post} />)
        ) : (
          <View style={styles.noPostsBox}>
            <Text style={styles.noPostsText}>
              You haven&apos;t posted yet as this user. Use the &apos;+&apos; button to post!
            </Text>
          </View>
        )}

        {/* Account Actions */}
        <View style={styles.actionsContainer}>
          <TouchableOpacity
            style={styles.logoutButton}
            onPress={handleLogout}
            activeOpacity={0.7}
          >
            <Ionicons name="log-out-outline" size={18} color="#DC2626" />
            <Text style={styles.logoutButtonText}>Log Out / Switch Account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* ===================== CHANGE PHOTO MODAL ===================== */}
      <Modal
        visible={isPhotoModalOpen}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsPhotoModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.bottomSheetCard}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Change Profile Photo</Text>
              <TouchableOpacity onPress={() => setIsPhotoModalOpen(false)}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Gallery Upload Option */}
            <TouchableOpacity
              style={styles.sheetActionBtn}
              onPress={handlePickFromGallery}
              activeOpacity={0.75}
            >
              <Ionicons name="images-outline" size={20} color={VillageTheme.colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetActionText}>Upload from Device Gallery</Text>
                <Text style={styles.sheetActionSub}>Choose any photo from your phone</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </TouchableOpacity>

            {/* Sample Avatars Selector */}
            <Text style={styles.sheetSectionLabel}>Or choose a sample avatar:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.avatarSampleRow}>
              {SAMPLE_AVATARS.map((sample, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={styles.sampleAvatarItem}
                  onPress={() => handleSelectSample(sample.uri)}
                  activeOpacity={0.8}
                >
                  <Image source={{ uri: sample.uri }} style={styles.sampleAvatarImg} />
                  <Text style={styles.sampleAvatarLabel}>{sample.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Remove photo option if user has one */}
            {hasAvatar && (
              <TouchableOpacity
                style={styles.removePhotoBtn}
                onPress={handleRemovePhoto}
                activeOpacity={0.75}
              >
                <Ionicons name="trash-outline" size={18} color="#DC2626" />
                <Text style={styles.removePhotoText}>Remove Photo (Use Initials)</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>

      <Modal
        visible={isUpdatingAvatar}
        transparent
        animationType="fade"
        onRequestClose={() => {}}
      >
        <View style={styles.avatarLoadingOverlay}>
          <View style={styles.avatarLoadingCard}>
            <ActivityIndicator size="large" color={VillageTheme.colors.primary} />
            <Text style={styles.avatarLoadingText}>Updating profile photo...</Text>
          </View>
        </View>
      </Modal>

      {/* ===================== EDIT PROFILE DETAILS MODAL ===================== */}
      <Modal
        visible={isEditProfileOpen}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsEditProfileOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.bottomSheetCard}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Edit Profile Details</Text>
              <TouchableOpacity onPress={() => setIsEditProfileOpen(false)}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            {modalError ? (
              <View style={styles.modalErrorBox}>
                <Ionicons name="alert-circle" size={15} color="#DC2626" />
                <Text style={styles.modalErrorText}>{modalError}</Text>
              </View>
            ) : null}

            {modalSuccess ? (
              <View style={styles.modalSuccessBox}>
                <Ionicons name="checkmark-circle" size={15} color="#059669" />
                <Text style={styles.modalSuccessText}>{modalSuccess}</Text>
              </View>
            ) : null}

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Full Name */}
              <Text style={styles.formLabel}>Full Name</Text>
              <TextInput
                style={styles.formInput}
                value={editName}
                onChangeText={setEditName}
                placeholder="Enter full name"
                placeholderTextColor="#94A3B8"
              />

              {/* Username */}
              <Text style={styles.formLabel}>Username (Unique ID)</Text>
              <TextInput
                style={styles.formInput}
                value={editUsername}
                onChangeText={setEditUsername}
                placeholder="Enter username"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
              />

              {/* Email */}
              <Text style={styles.formLabel}>Email Address (Unique)</Text>
              <TextInput
                style={styles.formInput}
                value={editEmail}
                onChangeText={setEditEmail}
                placeholder="Enter email address"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
              />

              {/* Ward / Street */}
              <Text style={styles.formLabel}>Ward / Street</Text>
              <TextInput
                style={styles.formInput}
                value={editWard}
                onChangeText={setEditWard}
                placeholder="e.g. Ward 3 - South Street"
                placeholderTextColor="#94A3B8"
              />

              {/* Phone */}
              <Text style={styles.formLabel}>Phone Number (Optional)</Text>
              <TextInput
                style={styles.formInput}
                value={editPhone}
                onChangeText={setEditPhone}
                placeholder="e.g. +91 98765 43210"
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
              />

              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSaveProfileDetails}
                activeOpacity={0.8}
              >
                <Text style={styles.saveBtnText}>Save Profile Details</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ===================== CHANGE PASSWORD MODAL ===================== */}
      <Modal
        visible={isPasswordModalOpen}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsPasswordModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.bottomSheetCard}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Change Account Password</Text>
              <TouchableOpacity onPress={() => setIsPasswordModalOpen(false)}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            {modalError ? (
              <View style={styles.modalErrorBox}>
                <Ionicons name="alert-circle" size={15} color="#DC2626" />
                <Text style={styles.modalErrorText}>{modalError}</Text>
              </View>
            ) : null}

            {modalSuccess ? (
              <View style={styles.modalSuccessBox}>
                <Ionicons name="checkmark-circle" size={15} color="#059669" />
                <Text style={styles.modalSuccessText}>{modalSuccess}</Text>
              </View>
            ) : null}

            {/* Current Password */}
            <Text style={styles.formLabel}>Current Password</Text>
            <View style={styles.passwordInputWrapper}>
              <TextInput
                style={styles.passwordInput}
                value={currentPassword}
                onChangeText={setCurrentPassword}
                placeholder="Enter current password"
                placeholderTextColor="#94A3B8"
                secureTextEntry={!showCurrentPass}
              />
              <TouchableOpacity
                onPress={() => setShowCurrentPass(!showCurrentPass)}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showCurrentPass ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color="#64748B"
                />
              </TouchableOpacity>
            </View>

            {/* New Password */}
            <Text style={styles.formLabel}>New Password (min 4 characters)</Text>
            <View style={styles.passwordInputWrapper}>
              <TextInput
                style={styles.passwordInput}
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="Enter new password"
                placeholderTextColor="#94A3B8"
                secureTextEntry={!showNewPass}
              />
              <TouchableOpacity
                onPress={() => setShowNewPass(!showNewPass)}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showNewPass ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color="#64748B"
                />
              </TouchableOpacity>
            </View>

            {/* Confirm New Password */}
            <Text style={styles.formLabel}>Confirm New Password</Text>
            <TextInput
              style={styles.formInput}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Confirm new password"
              placeholderTextColor="#94A3B8"
              secureTextEntry={!showNewPass}
            />

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleSavePassword}
              activeOpacity={0.8}
            >
              <Text style={styles.saveBtnText}>Update Password</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ===================== AI CAPTION CHATBOT MODAL ===================== */}
      <AICaptionModal
        visible={isAICaptionOpen}
        onClose={() => setIsAICaptionOpen(false)}
        villageName={currentUser?.village || 'Chinnalapatti'}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: VillageTheme.colors.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 90,
  },
  profileCard: {
    backgroundColor: VillageTheme.colors.surface,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: VillageTheme.colors.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 16,
    marginTop: 10,
  },
  avatarWrapper: {
    position: 'relative',
    marginBottom: 10,
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 3,
    borderColor: VillageTheme.colors.primary,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
  },
  initialsAvatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: VillageTheme.colors.primary,
    borderWidth: 3,
    borderColor: VillageTheme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  initialsText: {
    fontSize: 34,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  cameraBadgeBtn: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: VillageTheme.colors.primary,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },
  userName: {
    fontSize: 19,
    fontWeight: '800',
    color: VillageTheme.colors.textPrimary,
  },
  userUsername: {
    fontSize: 12.5,
    color: VillageTheme.colors.primary,
    fontWeight: '700',
    marginTop: 1,
  },
  userTitle: {
    fontSize: 13,
    color: VillageTheme.colors.textMuted,
    marginTop: 3,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    alignItems: 'center',
  },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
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
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  userBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0369A1',
  },
  villagePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  villagePillText: {
    fontSize: 11,
    color: '#4B5563',
    fontWeight: '600',
  },
  wardText: {
    fontSize: 11.5,
    color: VillageTheme.colors.textMuted,
    marginTop: 6,
  },
  profileOptionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
    width: '100%',
    justifyContent: 'center',
  },
  optionPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  aiCaptionPillBtn: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  optionPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: VillageTheme.colors.textPrimary,
  },
  aiCaptionPillText: {
    color: '#15803D',
  },
  switchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: VillageTheme.colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginTop: 16,
    width: '100%',
    justifyContent: 'center',
  },
  switchButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  sectionCard: {
    backgroundColor: VillageTheme.colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: VillageTheme.colors.borderLight,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 1,
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: VillageTheme.colors.textPrimary,
  },
  permissionsTable: {
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderRadius: 10,
    padding: 10,
  },
  permRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    alignItems: 'center',
  },
  permSection: {
    fontSize: 12,
    fontWeight: '600',
    color: VillageTheme.colors.textPrimary,
  },
  permValue: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  permAllow: {
    color: '#047857',
  },
  permDeny: {
    color: '#DC2626',
  },
  noPostsBox: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  noPostsText: {
    fontSize: 12,
    color: VillageTheme.colors.textMuted,
    textAlign: 'center',
  },
  actionsContainer: {
    gap: 10,
    marginTop: 4,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: VillageTheme.colors.surface,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
    paddingVertical: 12,
    borderRadius: 12,
  },
  secondaryButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: VillageTheme.colors.textSecondary,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingVertical: 12,
    borderRadius: 12,
  },
  logoutButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#DC2626',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  avatarLoadingOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  avatarLoadingCard: {
    minWidth: 210,
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 24,
    paddingVertical: 22,
    borderRadius: 14,
    backgroundColor: VillageTheme.colors.surface,
  },
  avatarLoadingText: {
    fontSize: 14,
    fontWeight: '600',
    color: VillageTheme.colors.textPrimary,
  },
  bottomSheetCard: {
    backgroundColor: VillageTheme.colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '85%',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: VillageTheme.colors.textPrimary,
  },
  sheetActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
    padding: 14,
    borderRadius: 12,
    marginBottom: 14,
  },
  sheetActionText: {
    fontSize: 14,
    fontWeight: '700',
    color: VillageTheme.colors.textPrimary,
  },
  sheetActionSub: {
    fontSize: 11,
    color: VillageTheme.colors.textMuted,
    marginTop: 2,
  },
  sheetSectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: VillageTheme.colors.textSecondary,
    marginBottom: 8,
    marginTop: 4,
  },
  avatarSampleRow: {
    flexDirection: 'row',
    marginBottom: 14,
  },
  sampleAvatarItem: {
    alignItems: 'center',
    marginRight: 12,
    width: 60,
  },
  sampleAvatarImg: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: VillageTheme.colors.primary,
  },
  sampleAvatarLabel: {
    fontSize: 10,
    color: VillageTheme.colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    fontWeight: '600',
  },
  removePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    marginTop: 4,
  },
  removePhotoText: {
    fontSize: 13,
    color: '#DC2626',
    fontWeight: '700',
  },
  modalErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 8,
    borderRadius: 8,
    marginBottom: 12,
  },
  modalErrorText: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
  },
  modalSuccessBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    padding: 8,
    borderRadius: 8,
    marginBottom: 12,
  },
  modalSuccessText: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '600',
  },
  formLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: VillageTheme.colors.textPrimary,
    marginBottom: 5,
    marginTop: 6,
  },
  formInput: {
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: VillageTheme.colors.textPrimary,
    marginBottom: 8,
  },
  passwordInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 9,
    fontSize: 13.5,
    color: VillageTheme.colors.textPrimary,
  },
  eyeBtn: {
    padding: 6,
  },
  saveBtn: {
    backgroundColor: VillageTheme.colors.primary,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 14,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
