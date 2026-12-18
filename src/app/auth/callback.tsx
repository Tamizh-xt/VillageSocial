import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { VillageTheme } from '@/constants/theme';

export default function AuthCallbackScreen() {
  const url = Linking.useLinkingURL();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    if (!url) return;

    const completeConfirmation = async () => {
      const [base, hash = ''] = url.split('#');
      const params = new URLSearchParams(hash || base.split('?')[1] || '');
      const accessToken = params.get('access_token');
      const refreshToken = params.get('refresh_token');
      const tokenHash = params.get('token_hash');
      const type = params.get('type');
      const code = params.get('code');
      let error: Error | null = null;

      if (accessToken && refreshToken) {
        ({ error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken }));
      } else if (tokenHash && type === 'email') {
        ({ error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' }));
      } else if (code) {
        ({ error } = await supabase.auth.exchangeCodeForSession(code));
      } else {
        error = new Error(params.get('error_description') || 'Confirmation link is invalid or expired.');
      }

      if (error) {
        setMessage(error.message);
        setStatus('error');
        return;
      }

      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        setMessage('Email confirmed, but sign-out failed. Please return to sign in.');
      } else {
        setMessage('Email confirmed. You can now sign in with your email and password.');
      }
      setStatus('success');
    };

    void completeConfirmation();
  }, [url]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {status === 'loading' ? (
          <ActivityIndicator size="large" color={VillageTheme.colors.primary} />
        ) : (
          <Ionicons
            name={status === 'success' ? 'checkmark-circle' : 'alert-circle'}
            size={48}
            color={status === 'success' ? '#059669' : '#DC2626'}
          />
        )}
        <Text style={styles.title}>{status === 'success' ? 'Email Confirmed' : status === 'error' ? 'Confirmation Failed' : 'Confirming Email'}</Text>
        <Text style={styles.message}>{message}</Text>
        {status !== 'loading' && (
          <TouchableOpacity style={styles.button} onPress={() => router.replace('/')}>
            <Text style={styles.buttonText}>Continue to Sign In</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: VillageTheme.colors.background },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28 },
  title: { marginTop: 16, fontSize: 22, fontWeight: '800', color: VillageTheme.colors.textPrimary },
  message: { marginTop: 8, fontSize: 15, lineHeight: 22, textAlign: 'center', color: VillageTheme.colors.textSecondary },
  button: { marginTop: 24, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 8, backgroundColor: VillageTheme.colors.primary },
  buttonText: { color: '#FFFFFF', fontWeight: '700' },
});