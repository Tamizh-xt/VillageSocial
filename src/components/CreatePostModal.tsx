import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Image,
  ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { PostCategory, IssueStatus, PostType } from '@/types';
import { VillageTheme } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { usePosts } from '@/context/PostContext';

const CHINNALAPATTI_LOCATIONS = [
  { name: 'Thevar silai chinnnalapatti', lat: 10.29005205523744, lng: 77.91822761234287},
  { name: 'Chinnalapatti Bus Stand', lat: 10.28789098134633, lng: 77.91906447493712},
  { name: 'Poonjolai', lat: 10.283459786434, lng: 77.91905968584899},
  { name: 'Sri Anjali Varadha Anjaneyar Temple', lat: 10.288597731065387, lng: 77.91306671668495},
  { name: 'Devangar Higher Secondary School', lat: 10.283770947245218, lng: 77.91493724417863},
  { name: 'Primary Health Centre (PHC)', lat: 10.284634829517934, lng: 77.9216756215117 },
  { name: 'Chinnalapatti Police Station', lat: 10.287304820524328, lng: 77.9149329348881 },
  { name: 'Chinnalapatti Town Panchayat Office', lat: 10.286777371597333, lng: 77.91464764715164 },
  { name: 'Kasthurba Hospital', lat: 10.279222058903452, lng: 77.92307082225071 },
  { name: 'Sri Sivasubramaniaswamy Temple', lat: 10.290920223613854, lng: 77.91588696447252 },
];

export function CreatePostModal() {
  const { currentUser, isAdmin } = useAuth();
  const {
    isCreateModalOpen,
    setIsCreateModalOpen,
    createPost,
    canUserPostInCategory,
    prefilledLocation,
    setPrefilledLocation,
  } = usePosts();

  // If user is regular villager, default category to 'issues'
  const [category, setCategory] = useState<PostCategory>(isAdmin ? 'announcement' : 'issues');
  const [postType, setPostType] = useState<PostType>('regular');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [images, setImages] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [location, setLocation] = useState('');
  const [selectedCoords, setSelectedCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [status, setStatus] = useState<IssueStatus>('open');
  const [eventDate, setEventDate] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Handle prefilled location from map screen
  React.useEffect(() => {
    if (prefilledLocation && isCreateModalOpen) {
      queueMicrotask(() => {
        setLocation(prefilledLocation.location);
        setSelectedCoords(prefilledLocation.mapCoords);
      });
    }
  }, [prefilledLocation, isCreateModalOpen]);

  const handleClose = (afterPublish = false) => {
    if (isSubmitting && !afterPublish) return;
    setTitle('');
    setContent('');
    setLocation('');
    setSelectedCoords(null);
    setPrefilledLocation(null);
    setEventDate('');
    setStatus('open');
    setPostType('regular');
    setPollOptions(['', '']);
    setImages([]);
    setErrorMessage('');
    setIsCreateModalOpen(false);
  };

  const handleCategorySelect = (selectedCat: PostCategory) => {
    setErrorMessage('');
    if (!canUserPostInCategory(selectedCat, currentUser)) {
      setErrorMessage(
        '⚠️ Role Restriction: Only Panchayat Admins can publish Official Announcements and News. Villagers can post in Issues & Festivals.'
      );
      return;
    }
    setCategory(selectedCat);
  };

  const handleAddPollOption = () => {
    if (pollOptions.length >= 5) {
      setErrorMessage('A poll can have maximum 5 options.');
      return;
    }
    setPollOptions([...pollOptions, '']);
  };

  const handlePollOptionChange = (text: string, index: number) => {
    const updated = [...pollOptions];
    updated[index] = text;
    setPollOptions(updated);
  };

  const handleRemovePollOption = (index: number) => {
    if (pollOptions.length <= 2) {
      setErrorMessage('A poll must have at least 2 options.');
      return;
    }
    setPollOptions(pollOptions.filter((_, i) => i !== index));
  };

  const handlePickImage = async () => {
    try {
      setErrorMessage('');
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission Needed', 'Please allow gallery access to upload photos.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImages((prev) => [...prev, result.assets[0].uri]);
      }
    } catch (err) {
      console.warn('Error picking image:', err);
    }
  };

  const handleAddSampleImage = (url: string) => {
    if (images.includes(url)) return;
    setImages((prev) => [...prev, url]);
  };

  const handleRemoveImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setErrorMessage('');
    if (!title.trim()) {
      setErrorMessage('Please enter a post title.');
      return;
    }
    if (!content.trim()) {
      setErrorMessage('Please write details for your post.');
      return;
    }

    let validPollOptions: string[] | undefined = undefined;
    if (postType === 'poll') {
      const filtered = pollOptions.map((opt) => opt.trim()).filter((opt) => opt.length > 0);
      if (filtered.length < 2) {
        setErrorMessage('Poll posts must have at least 2 non-empty options.');
        return;
      }
      validPollOptions = filtered;
    }

    setIsSubmitting(true);
    try {
      const result = await createPost({
        title: title.trim(),
        content: content.trim(),
        category,
        postType,
        pollOptions: validPollOptions,
        images: images.length > 0 ? images : undefined,
        location: location.trim(),
        mapCoords: selectedCoords || undefined,
        status: category === 'issues' ? status : undefined,
        eventDate: category === 'festivals' ? eventDate.trim() : undefined,
      });

      if (result.success) {
        if (Platform.OS === 'web') {
          alert('Post published successfully to village feed!');
        } else {
          Alert.alert('Success', 'Post published to village feed!');
        }
        handleClose(true);
      } else {
        setErrorMessage(result.error || 'Failed to create post.');
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Failed to create post.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const categories: { key: PostCategory; label: string; icon: any; adminOnly: boolean }[] = [
    { key: 'announcement', label: 'Announcement', icon: 'megaphone', adminOnly: true },
    { key: 'news', label: 'News', icon: 'newspaper', adminOnly: true },
    { key: 'issues', label: 'Issue', icon: 'alert-circle', adminOnly: false },
    { key: 'festivals', label: 'Festival', icon: 'sparkles', adminOnly: false },
  ];

  return (
    <Modal
      visible={isCreateModalOpen}
      animationType="slide"
      transparent={true}
      onRequestClose={() => { if (!isSubmitting) handleClose(); }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalOverlay}
      >
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>Create Village Post</Text>
              <Text style={styles.modalSubtitle}>Share with {currentUser?.village || 'the village'}</Text>
            </View>
            <TouchableOpacity onPress={() => handleClose()} style={styles.closeButton} disabled={isSubmitting}>
              <Ionicons name="close" size={22} color={VillageTheme.colors.textSecondary} />
            </TouchableOpacity>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Role Notice Banner */}
            <View
              style={[
                styles.roleNoticeBox,
                isAdmin ? styles.roleNoticeAdmin : styles.roleNoticeUser,
              ]}
            >
              <Ionicons
                name={isAdmin ? 'shield-checkmark' : 'person-circle'}
                size={18}
                color={isAdmin ? '#92400E' : '#0369A1'}
              />
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.roleNoticeTitle,
                    { color: isAdmin ? '#92400E' : '#0369A1' },
                  ]}
                >
                  {isAdmin
                    ? '👑 Panchayat Admin Account'
                    : '👤 Resident Villager Account'}
                </Text>
                <Text style={styles.roleNoticeDesc}>
                  {isAdmin
                    ? 'Full posting privileges: Can post in Announcements, News, Issues, & Festivals.'
                    : 'Community privileges: You can post in Issues & Festivals. (Announcements & News require Admin).'
                  }
                </Text>
              </View>
            </View>

            {/* Error Message if any */}
            {errorMessage ? (
              <View style={styles.errorBox}>
                <Ionicons name="warning" size={16} color="#DC2626" />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* Category Selection */}
            <Text style={styles.sectionLabel}>Select Section / Category</Text>
            <View style={styles.categoryGrid}>
              {categories.map((item) => {
                const isSelected = category === item.key;
                const isLocked = !isAdmin && item.adminOnly;

                return (
                  <TouchableOpacity
                    key={item.key}
                    style={[
                      styles.categoryOption,
                      isSelected && styles.categoryOptionSelected,
                      isLocked && styles.categoryOptionLocked,
                    ]}
                    onPress={() => handleCategorySelect(item.key)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.categoryIconRow}>
                      <Ionicons
                        name={item.icon}
                        size={16}
                        color={
                          isLocked
                            ? '#9CA3AF'
                            : isSelected
                            ? '#FFFFFF'
                            : VillageTheme.colors.primary
                        }
                      />
                      {isLocked && (
                        <Ionicons
                          name="lock-closed"
                          size={12}
                          color="#EF4444"
                          style={{ marginLeft: 3 }}
                        />
                      )}
                    </View>
                    <Text
                      style={[
                        styles.categoryOptionText,
                        isSelected && styles.categoryOptionTextSelected,
                        isLocked && styles.categoryOptionTextLocked,
                      ]}
                    >
                      {item.label}
                    </Text>
                    {item.adminOnly && !isAdmin && (
                      <Text style={styles.adminOnlyTag}>Admin</Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Post Type Selection */}
            <Text style={styles.sectionLabel}>Post Type</Text>
            <View style={styles.postTypeRow}>
              <TouchableOpacity
                style={[
                  styles.postTypeOption,
                  postType === 'regular' && styles.postTypeRegularSelected,
                ]}
                onPress={() => setPostType('regular')}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="document-text-outline"
                  size={16}
                  color={postType === 'regular' ? '#1E6F3D' : '#64748B'}
                />
                <Text
                  style={[
                    styles.postTypeOptionText,
                    postType === 'regular' && styles.postTypeRegularTextSelected,
                  ]}
                >
                  Regular
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.postTypeOption,
                  postType === 'poll' && styles.postTypePollSelected,
                ]}
                onPress={() => setPostType('poll')}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="stats-chart"
                  size={16}
                  color={postType === 'poll' ? '#4F46E5' : '#64748B'}
                />
                <Text
                  style={[
                    styles.postTypeOptionText,
                    postType === 'poll' && styles.postTypePollTextSelected,
                  ]}
                >
                  📊 Poll
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.postTypeOption,
                  postType === 'important' && styles.postTypeImportantSelected,
                ]}
                onPress={() => setPostType('important')}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="star"
                  size={16}
                  color={postType === 'important' ? '#B45309' : '#64748B'}
                />
                <Text
                  style={[
                    styles.postTypeOptionText,
                    postType === 'important' && styles.postTypeImportantTextSelected,
                  ]}
                >
                  ⭐ Important
                </Text>
              </TouchableOpacity>
            </View>

            {/* Informational banners for special post types */}
            {postType === 'important' && (
              <View style={styles.importantNoticeBanner}>
                <Ionicons name="sparkles" size={16} color="#B45309" />
                <Text style={styles.importantNoticeText}>
                  Important posts are highlighted with a distinct gold badge & color in the village feed.
                </Text>
              </View>
            )}

            {/* Title Input */}
            <Text style={styles.sectionLabel}>Title *</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g. Drinking water issue near Ward 3 / Harvest festival sports"
              placeholderTextColor="#9CA3AF"
              value={title}
              onChangeText={setTitle}
            />

            {/* Content Input */}
            <Text style={styles.sectionLabel}>
              {postType === 'poll' ? 'Poll Question / Description *' : 'Details / Description *'}
            </Text>
            <TextInput
              style={[styles.textInput, styles.textArea]}
              placeholder={
                postType === 'poll'
                  ? 'Ask a question or explain what villagers should vote for...'
                  : 'Explain the details clearly so villagers and the panchayat can review...'
              }
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={4}
              value={content}
              onChangeText={setContent}
              textAlignVertical="top"
            />

            {/* Poll Options Builder (only visible if poll is selected) */}
            {postType === 'poll' && (
              <View style={styles.pollSection}>
                <View style={styles.pollHeaderRow}>
                  <Text style={styles.sectionLabel}>Poll Options (Min 2, Max 5)</Text>
                  <Text style={styles.pollCounterText}>{pollOptions.length} / 5</Text>
                </View>

                {pollOptions.map((opt, idx) => (
                  <View key={idx} style={styles.pollOptionInputRow}>
                    <View style={styles.pollOptionNumberBadge}>
                      <Text style={styles.pollOptionNumberText}>{idx + 1}</Text>
                    </View>
                    <TextInput
                      style={[styles.textInput, styles.pollTextInput]}
                      placeholder={`Option ${idx + 1} (e.g. ${
                        idx === 0
                          ? 'Agree / Near Water Tank'
                          : idx === 1
                          ? 'Disagree / Near Bus Stand'
                          : 'Alternative option'
                      })`}
                      placeholderTextColor="#9CA3AF"
                      value={opt}
                      onChangeText={(val) => handlePollOptionChange(val, idx)}
                    />
                    {pollOptions.length > 2 && (
                      <TouchableOpacity
                        style={styles.removePollOptionBtn}
                        onPress={() => handleRemovePollOption(idx)}
                      >
                        <Ionicons name="trash-outline" size={16} color="#EF4444" />
                      </TouchableOpacity>
                    )}
                  </View>
                ))}

                {pollOptions.length < 5 && (
                  <TouchableOpacity
                    style={styles.addOptionButton}
                    onPress={handleAddPollOption}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="add-circle-outline" size={16} color="#4F46E5" />
                    <Text style={styles.addOptionButtonText}>+ Add Another Option</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Photo Upload Section */}
            <View style={styles.photoUploadContainer}>
              <View style={styles.photoUploadHeader}>
                <Text style={styles.sectionLabel}>Attach Photos (Optional)</Text>
                {images.length > 0 && (
                  <Text style={styles.imageCountText}>{images.length} photo(s) selected</Text>
                )}
              </View>

              {/* Upload Button */}
              <TouchableOpacity
                style={styles.uploadPhotoBtn}
                onPress={handlePickImage}
                activeOpacity={0.7}
              >
                <Ionicons name="camera" size={18} color="#1E6F3D" />
                <Text style={styles.uploadPhotoBtnText}>Choose from Device Gallery</Text>
              </TouchableOpacity>

              {/* Quick Preset Village Photos */}
              <Text style={styles.presetLabel}>Or select a village sample photo:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.presetScroll}>
                {[
                  {
                    name: '🛕 Temple / Festival',
                    url: 'https://images.unsplash.com/photo-1548013146-72479768bada?w=800&auto=format&fit=crop',
                  },
                  {
                    name: '🩺 Medical Camp',
                    url: 'https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?w=800&auto=format&fit=crop',
                  },
                  {
                    name: '🌾 Harvest Farm',
                    url: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=800&auto=format&fit=crop',
                  },
                  {
                    name: '💧 Water Tank Issue',
                    url: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop',
                  },
                ].map((sample, i) => (
                  <TouchableOpacity
                    key={i}
                    style={styles.sampleChip}
                    onPress={() => handleAddSampleImage(sample.url)}
                  >
                    <Text style={styles.sampleChipText}>{sample.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Photos Preview */}
              {images.length > 0 && (
                <View style={styles.previewImagesGrid}>
                  {images.map((imgUri, index) => (
                    <View key={index} style={styles.imagePreviewWrapper}>
                      <Image source={{ uri: imgUri }} style={styles.imagePreview} />
                      <TouchableOpacity
                        style={styles.removeImageOverlay}
                        onPress={() => handleRemoveImage(index)}
                      >
                        <Ionicons name="close" size={14} color="#FFFFFF" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Location Input & Suggestions */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
              <Text style={styles.sectionLabel}>Location / Street / Ward in Chinnalapatti</Text>
              {selectedCoords && (
                <View style={styles.gpsBadge}>
                  <Ionicons name="navigate" size={11} color="#059669" />
                  <Text style={styles.gpsBadgeText}>
                    {selectedCoords.latitude.toFixed(4)}, {selectedCoords.longitude.toFixed(4)}
                  </Text>
                </View>
              )}
            </View>
            <TextInput
              style={styles.textInput}
              placeholder="e.g. Anjali Roundana, Main Bazaar, Poonjolai Street"
              placeholderTextColor="#9CA3AF"
              value={location}
              onChangeText={(text) => {
                setLocation(text);
              }}
            />
            {/* Quick Chinnalapatti location chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.landmarkChipScroll}
            >
              {CHINNALAPATTI_LOCATIONS.map((loc, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={[
                    styles.landmarkChip,
                    location === loc.name && styles.landmarkChipActive,
                  ]}
                  onPress={() => {
                    setLocation(loc.name);
                    setSelectedCoords({ latitude: loc.lat, longitude: loc.lng });
                  }}
                >
                  <Ionicons
                    name="location-sharp"
                    size={12}
                    color={location === loc.name ? '#059669' : '#4B5563'}
                  />
                  <Text
                    style={[
                      styles.landmarkChipText,
                      location === loc.name && styles.landmarkChipTextActive,
                    ]}
                  >
                    {loc.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Category-Specific Fields */}
            {category === 'issues' && (
              <View style={styles.extraFieldGroup}>
                <Text style={styles.sectionLabel}>Initial Issue Status</Text>
                <View style={styles.statusRow}>
                  {(['open', 'in-progress'] as IssueStatus[]).map((st) => (
                    <TouchableOpacity
                      key={st}
                      style={[
                        styles.statusOption,
                        status === st && styles.statusOptionSelected,
                      ]}
                      onPress={() => setStatus(st)}
                    >
                      <Text
                        style={[
                          styles.statusOptionText,
                          status === st && styles.statusOptionTextSelected,
                        ]}
                      >
                        {st === 'open' ? '🔴 Open' : '🟡 In Progress'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {category === 'festivals' && (
              <View style={styles.extraFieldGroup}>
                <Text style={styles.sectionLabel}>Festival Date & Time (Optional)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Oct 14 - 17, 2026 or This Friday at 6 PM"
                  placeholderTextColor="#9CA3AF"
                  value={eventDate}
                  onChangeText={setEventDate}
                />
              </View>
            )}

            {/* Action Buttons */}
            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => handleClose()}
                disabled={isSubmitting}
                activeOpacity={0.7}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
                onPress={handleSubmit}
                disabled={isSubmitting}
                activeOpacity={0.8}
              >
                {isSubmitting ? (
                  <>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.submitButtonText}>Publishing...</Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="paper-plane-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.submitButtonText}>Publish to Feed</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
        {isSubmitting && (
          <View style={styles.submittingOverlay} accessibilityRole="progressbar">
            <ActivityIndicator size="large" color={VillageTheme.colors.primary} />
            <Text style={styles.submittingTitle}>Publishing your post</Text>
            <Text style={styles.submittingMessage}>Uploading photos and saving to the village feed...</Text>
          </View>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: VillageTheme.colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: VillageTheme.colors.borderLight,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: VillageTheme.colors.textPrimary,
  },
  modalSubtitle: {
    fontSize: 12,
    color: VillageTheme.colors.textMuted,
    marginTop: 1,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  roleNoticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 10,
    gap: 10,
    marginBottom: 14,
    borderWidth: 1,
  },
  roleNoticeAdmin: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  roleNoticeUser: {
    backgroundColor: '#E0F2FE',
    borderColor: '#BAE6FD',
  },
  roleNoticeTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  roleNoticeDesc: {
    fontSize: 11,
    color: '#4B5563',
    marginTop: 2,
    lineHeight: 15,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    padding: 10,
    borderRadius: 8,
    gap: 8,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
    flex: 1,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: VillageTheme.colors.textPrimary,
    marginBottom: 6,
    marginTop: 8,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  categoryOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    gap: 6,
  },
  categoryOptionSelected: {
    backgroundColor: VillageTheme.colors.primary,
    borderColor: VillageTheme.colors.primary,
  },
  categoryOptionLocked: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
    opacity: 0.65,
  },
  categoryIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryOptionText: {
    fontSize: 12,
    fontWeight: '600',
    color: VillageTheme.colors.textPrimary,
  },
  categoryOptionTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  categoryOptionTextLocked: {
    color: '#9CA3AF',
  },
  adminOnlyTag: {
    fontSize: 9,
    fontWeight: '700',
    color: '#DC2626',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  textInput: {
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: VillageTheme.colors.textPrimary,
    marginBottom: 6,
  },
  textArea: {
    minHeight: 80,
  },
  landmarkChipScroll: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  landmarkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginRight: 6,
  },
  landmarkChipText: {
    fontSize: 11,
    color: '#4B5563',
  },
  extraFieldGroup: {
    marginTop: 4,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  statusOption: {
    flex: 1,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: VillageTheme.colors.surfaceSubtle,
  },
  statusOptionSelected: {
    borderColor: VillageTheme.colors.primary,
    backgroundColor: VillageTheme.colors.primaryLight,
  },
  statusOptionText: {
    fontSize: 12,
    fontWeight: '600',
    color: VillageTheme.colors.textPrimary,
  },
  statusOptionTextSelected: {
    color: VillageTheme.colors.primary,
    fontWeight: '700',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 18,
    marginBottom: 20,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
    alignItems: 'center',
    backgroundColor: VillageTheme.colors.surfaceSubtle,
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: VillageTheme.colors.textSecondary,
  },
  submitButton: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: VillageTheme.colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: VillageTheme.colors.primaryDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  submitButtonDisabled: {
    opacity: 0.75,
  },
  submitButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  postTypeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  postTypeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 10,
    gap: 5,
  },
  postTypeOptionText: {
    fontSize: 12,
    fontWeight: '600',
    color: VillageTheme.colors.textSecondary,
  },
  postTypeRegularSelected: {
    backgroundColor: VillageTheme.colors.primaryLight,
    borderColor: VillageTheme.colors.primary,
  },
  postTypeRegularTextSelected: {
    color: VillageTheme.colors.primary,
    fontWeight: '700',
  },
  postTypePollSelected: {
    backgroundColor: '#EEF2FF',
    borderColor: '#6366F1',
  },
  postTypePollTextSelected: {
    color: '#4F46E5',
    fontWeight: '700',
  },
  postTypeImportantSelected: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
  },
  postTypeImportantTextSelected: {
    color: '#B45309',
    fontWeight: '700',
  },
  importantNoticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFDF5',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 8,
    padding: 10,
    gap: 8,
    marginBottom: 12,
  },
  importantNoticeText: {
    fontSize: 11.5,
    color: '#92400E',
    fontWeight: '600',
    flex: 1,
    lineHeight: 16,
  },
  pollSection: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  pollHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  pollCounterText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6366F1',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  pollOptionInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  pollOptionNumberBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pollOptionNumberText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4F46E5',
  },
  pollTextInput: {
    flex: 1,
    marginBottom: 0,
    backgroundColor: '#FFFFFF',
  },
  removePollOptionBtn: {
    padding: 8,
  },
  addOptionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#818CF8',
    backgroundColor: '#EEF2FF',
    marginTop: 4,
  },
  addOptionButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4F46E5',
  },
  photoUploadContainer: {
    marginTop: 4,
    marginBottom: 12,
  },
  photoUploadHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  imageCountText: {
    fontSize: 11,
    color: '#1E6F3D',
    fontWeight: '700',
  },
  uploadPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: 8,
  },
  uploadPhotoBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#15803D',
  },
  presetLabel: {
    fontSize: 11,
    color: VillageTheme.colors.textMuted,
    marginBottom: 6,
  },
  presetScroll: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  sampleChip: {
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    marginRight: 6,
  },
  sampleChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: VillageTheme.colors.textSecondary,
  },
  previewImagesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  imagePreviewWrapper: {
    position: 'relative',
    width: 76,
    height: 76,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
  },
  submittingOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
  },
  submittingTitle: {
    marginTop: 16,
    color: VillageTheme.colors.textPrimary,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  submittingMessage: {
    marginTop: 6,
    color: VillageTheme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  actionButtonDisabled: {
    opacity: 0.75,
  },
  imagePreview: {
    width: '100%',
    height: '100%',
    borderRadius: 9,
  },
  removeImageOverlay: {
    position: 'absolute',
    top: 3,
    right: 3,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gpsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  gpsBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
  },
  landmarkChipActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#059669',
  },
  landmarkChipTextActive: {
    color: '#059669',
    fontWeight: '700',
  },
});
