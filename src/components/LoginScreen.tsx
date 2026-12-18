import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { VillageLogo } from './VillageLogo';
import { VillageTheme } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';

export function LoginScreen() {
  const { login, register, resendConfirmation } = useAuth();

  // Mode: 'login' | 'register'
  const [mode, setMode] = useState<'login' | 'register'>('login');

  // Sign In state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Create Account state
  const [regFullName, setRegFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regVillage, setRegVillage] = useState('Chinnalapatti');
  const [regWard, setRegWard] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [isResendingConfirmation, setIsResendingConfirmation] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleLogin = async () => {
    setErrorMessage('');
    setSuccessMessage('');

    const res = await login(username, password);
    if (!res.success) {
      setErrorMessage(res.error || 'Failed to sign in.');
    }
  };

  const handleCreateAccount = async () => {
    setErrorMessage('');
    setSuccessMessage('');

    const res = await register({
      fullName: regFullName,
      username: regUsername,
      email: regEmail,
      password: regPassword,
      village: regVillage,
      ward: regWard,
    });

    if (!res.success) {
      if (res.error?.toLowerCase().includes('rate-limited')) {
        setMode('login');
        setUsername(regEmail.trim().toLowerCase());
      }
      setErrorMessage(res.error || 'Failed to create account.');
    } else {
      setMode('login');
      setUsername(regEmail.trim().toLowerCase());
      setSuccessMessage('Account created. Check your email and confirm your address before signing in.');
    }
  };

  const handleResendConfirmation = async () => {
    setErrorMessage('');
    setSuccessMessage('');
    setIsResendingConfirmation(true);
    const result = await resendConfirmation(username);
    setIsResendingConfirmation(false);
    if (result.success) {
      setSuccessMessage('Confirmation email requested. Check your inbox and spam folder.');
    } else {
      setErrorMessage(result.error || 'Could not resend the confirmation email.');
    }
  };

  return (
    <SafeAreaView style={styles.safeContainer}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Logo & Hero Branding */}
          <View style={styles.heroSection}>
            <VillageLogo size="large" showSubtitle={true} />
            <Text style={styles.tagline}>
              Transparent local updates, community issue reporting, and festival celebrations.
            </Text>
          </View>

          {/* Form Card */}
          <View style={styles.formCard}>
            {/* Toggle Tabs: Sign In / Create Account */}
            <View style={styles.tabToggleRow}>
              <TouchableOpacity
                style={[styles.tabButton, mode === 'login' && styles.tabButtonActive]}
                onPress={() => {
                  setMode('login');
                  setErrorMessage('');
                  setSuccessMessage('');
                }}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="log-in-outline"
                  size={16}
                  color={mode === 'login' ? '#FFFFFF' : VillageTheme.colors.textMuted}
                />
                <Text
                  style={[
                    styles.tabButtonText,
                    mode === 'login' && styles.tabButtonTextActive,
                  ]}
                >
                  Sign In
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.tabButton, mode === 'register' && styles.tabButtonActive]}
                onPress={() => {
                  setMode('register');
                  setErrorMessage('');
                  setSuccessMessage('');
                }}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="person-add-outline"
                  size={16}
                  color={mode === 'register' ? '#FFFFFF' : VillageTheme.colors.textMuted}
                />
                <Text
                  style={[
                    styles.tabButtonText,
                    mode === 'register' && styles.tabButtonTextActive,
                  ]}
                >
                  Create Account
                </Text>
              </TouchableOpacity>
            </View>

            {/* Error Message */}
            {errorMessage ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color="#DC2626" />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* Success Message */}
            {successMessage ? (
              <View style={styles.successBox}>
                <Ionicons name="checkmark-circle" size={16} color="#059669" />
                <Text style={styles.successText}>{successMessage}</Text>
              </View>
            ) : null}

            {/* ===================== SIGN IN MODE ===================== */}
            {mode === 'login' && (
              <View>
                <Text style={styles.cardTitle}>Sign In to Village Portal</Text>
                <Text style={styles.cardSubtitle}>
                  Confirm your email address, then sign in with your email and password
                </Text>

                {/* Email Input */}
                <Text style={styles.inputLabel}>Email Address</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons
                    name="person-outline"
                    size={18}
                    color={VillageTheme.colors.textMuted}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Enter your email address"
                    placeholderTextColor="#9CA3AF"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    autoComplete="email"
                    value={username}
                    onChangeText={(text) => {
                      setUsername(text);
                      setErrorMessage('');
                    }}
                  />
                </View>

                {/* Password Input */}
                <Text style={styles.inputLabel}>Password</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color={VillageTheme.colors.textMuted}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Enter password"
                    placeholderTextColor="#9CA3AF"
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={(text) => {
                      setPassword(text);
                      setErrorMessage('');
                    }}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    style={styles.eyeIcon}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={VillageTheme.colors.textMuted}
                    />
                  </TouchableOpacity>
                </View>

                {/* Submit Button */}
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={handleLogin}
                  activeOpacity={0.8}
                >
                  <Text style={styles.actionButtonText}>Sign In</Text>
                  <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.resendConfirmationButton}
                  onPress={handleResendConfirmation}
                  disabled={isResendingConfirmation}
                  activeOpacity={0.75}
                >
                  <Text style={styles.resendConfirmationText}>
                    {isResendingConfirmation ? 'Requesting confirmation...' : 'Resend confirmation email'}
                  </Text>
                </TouchableOpacity>

                {/* Switch to Create Account link */}
                <View style={styles.switchModePrompt}>
                  <Text style={styles.switchModeText}>New to Village Social Media? </Text>
                  <TouchableOpacity onPress={() => setMode('register')}>
                    <Text style={styles.switchModeLink}>Create Account</Text>
                  </TouchableOpacity>
                </View>

              </View>
            )}

            {/* ===================== CREATE ACCOUNT MODE ===================== */}
            {mode === 'register' && (
              <View>
                <Text style={styles.cardTitle}>Register New Account</Text>
                <Text style={styles.cardSubtitle}>
                  Join your local village community network
                </Text>

                {/* Full Name */}
                <Text style={styles.inputLabel}>Full Name *</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons
                    name="person-outline"
                    size={18}
                    color={VillageTheme.colors.textMuted}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. K. Ramanathan"
                    placeholderTextColor="#9CA3AF"
                    value={regFullName}
                    onChangeText={(text) => {
                      setRegFullName(text);
                      setErrorMessage('');
                    }}
                  />
                </View>

                {/* Username */}
                <Text style={styles.inputLabel}>Choose Username *</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons
                    name="at-outline"
                    size={18}
                    color={VillageTheme.colors.textMuted}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. ramanathan_v"
                    placeholderTextColor="#9CA3AF"
                    autoCapitalize="none"
                    value={regUsername}
                    onChangeText={(text) => {
                      setRegUsername(text);
                      setErrorMessage('');
                    }}
                  />
                </View>

                {/* Email */}
                <Text style={styles.inputLabel}>Email Address *</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons
                    name="mail-outline"
                    size={18}
                    color={VillageTheme.colors.textMuted}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. name@example.com"
                    placeholderTextColor="#9CA3AF"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    autoComplete="email"
                    value={regEmail}
                    onChangeText={(text) => {
                      setRegEmail(text);
                      setErrorMessage('');
                    }}
                  />
                </View>

                {/* Password */}
                <Text style={styles.inputLabel}>Choose Password *</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color={VillageTheme.colors.textMuted}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="At least 8 characters"
                    placeholderTextColor="#9CA3AF"
                    secureTextEntry={!showRegPassword}
                    value={regPassword}
                    onChangeText={(text) => {
                      setRegPassword(text);
                      setErrorMessage('');
                    }}
                  />
                  <TouchableOpacity
                    onPress={() => setShowRegPassword(!showRegPassword)}
                    style={styles.eyeIcon}
                  >
                    <Ionicons
                      name={showRegPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={VillageTheme.colors.textMuted}
                    />
                  </TouchableOpacity>
                </View>

                {/* Village Name */}
                <Text style={styles.inputLabel}>Village / Gramam</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons
                    name="home-outline"
                    size={18}
                    color={VillageTheme.colors.textMuted}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. Chinnalapatti"
                    placeholderTextColor="#9CA3AF"
                    value={regVillage}
                    onChangeText={setRegVillage}
                  />
                </View>

                {/* Ward / Street */}
                <Text style={styles.inputLabel}>Ward / Street (Optional)</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons
                    name="location-outline"
                    size={18}
                    color={VillageTheme.colors.textMuted}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. Ward 3 - East Street"
                    placeholderTextColor="#9CA3AF"
                    value={regWard}
                    onChangeText={setRegWard}
                  />
                </View>

                {/* Profile Picture Notice */}
                <View style={styles.photoNoticeBox}>
                  <Ionicons name="camera-outline" size={16} color="#059669" />
                  <Text style={styles.photoNoticeText}>
                    Account will be created without a profile picture. You can upload your profile photo anytime from your Profile settings.
                  </Text>
                </View>

                {/* Submit Register Button */}
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={handleCreateAccount}
                  activeOpacity={0.8}
                >
                  <Text style={styles.actionButtonText}>Create Account</Text>
                  <Ionicons name="mail-outline" size={18} color="#FFFFFF" />
                </TouchableOpacity>

                {/* Switch to Sign In link */}
                <View style={styles.switchModePrompt}>
                  <Text style={styles.switchModeText}>Already have an account? </Text>
                  <TouchableOpacity onPress={() => setMode('login')}>
                    <Text style={styles.switchModeLink}>Sign In</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: VillageTheme.colors.background,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 36,
    paddingBottom: 40,
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  tagline: {
    fontSize: 13,
    color: VillageTheme.colors.textSecondary,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 18,
    paddingHorizontal: 16,
  },
  formCard: {
    backgroundColor: VillageTheme.colors.surface,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: VillageTheme.colors.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  tabToggleRow: {
    flexDirection: 'row',
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderRadius: 12,
    padding: 4,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 9,
    gap: 6,
  },
  tabButtonActive: {
    backgroundColor: VillageTheme.colors.primary,
    shadowColor: VillageTheme.colors.primaryDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 2,
  },
  tabButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: VillageTheme.colors.textMuted,
  },
  tabButtonTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: VillageTheme.colors.textPrimary,
  },
  cardSubtitle: {
    fontSize: 12.5,
    color: VillageTheme.colors.textMuted,
    marginTop: 2,
    marginBottom: 16,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 8,
    padding: 10,
    gap: 8,
    marginBottom: 14,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  successBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 8,
    padding: 10,
    gap: 8,
    marginBottom: 14,
  },
  successText: {
    color: '#059669',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: VillageTheme.colors.textPrimary,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: VillageTheme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 13.5,
    color: VillageTheme.colors.textPrimary,
  },
  eyeIcon: {
    padding: 4,
  },
  actionButton: {
    backgroundColor: VillageTheme.colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 10,
    marginTop: 4,
    shadowColor: VillageTheme.colors.primaryDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14.5,
  },
  resendConfirmationButton: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  resendConfirmationText: {
    color: VillageTheme.colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  switchModePrompt: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 14,
  },
  switchModeText: {
    fontSize: 13,
    color: VillageTheme.colors.textSecondary,
  },
  switchModeLink: {
    fontSize: 13,
    fontWeight: '700',
    color: VillageTheme.colors.primary,
  },
  roleSelectionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  roleChoice: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
    backgroundColor: VillageTheme.colors.surfaceSubtle,
  },
  roleChoiceSelected: {
    backgroundColor: VillageTheme.colors.primary,
    borderColor: VillageTheme.colors.primary,
  },
  roleChoiceTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: VillageTheme.colors.textPrimary,
  },
  roleChoiceTitleSelected: {
    color: '#FFFFFF',
  },
  roleChoiceSub: {
    fontSize: 9.5,
    color: VillageTheme.colors.textMuted,
    marginTop: 1,
  },
  roleChoiceSubSelected: {
    color: '#E2E8F0',
  },
  hintSection: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: VillageTheme.colors.borderLight,
  },
  hintTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: VillageTheme.colors.textSecondary,
    marginBottom: 10,
  },
  hintCardsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  hintPillAdmin: {
    flex: 1,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 10,
    padding: 10,
  },
  hintPillUser: {
    flex: 1,
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 10,
    padding: 10,
  },
  hintPillTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  hintPillRoleAdmin: {
    fontSize: 11,
    fontWeight: '800',
    color: '#92400E',
  },
  hintPillRoleUser: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0369A1',
  },
  hintPillCred: {
    fontSize: 10.5,
    color: '#4B5563',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  hintTapText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: VillageTheme.colors.primary,
    marginTop: 6,
  },
  photoNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    padding: 10,
    borderRadius: 8,
    marginBottom: 14,
  },
  photoNoticeText: {
    fontSize: 11.5,
    color: '#065F46',
    flex: 1,
    lineHeight: 16,
    fontWeight: '500',
  },
});
