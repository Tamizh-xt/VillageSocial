import React, { createContext, useContext, useState, useEffect } from 'react';
import * as Linking from 'expo-linking';
import { File as ExpoFile } from 'expo-file-system';
import { User, UserRole } from '@/types';
import { supabase } from '@/lib/supabase';

interface RegisterPayload {
  fullName: string;
  username: string;
  email: string;
  password: string;
  village: string;
  ward?: string;
}

interface UpdateProfilePayload {
  name?: string;
  username?: string;
  email?: string;
  avatar?: string;
  currentPassword?: string;
  newPassword?: string;
  ward?: string;
  phone?: string;
}

interface AuthContextType {
  currentUser: User | null;
  isAdmin: boolean;
  usesSupabase: true;
  login: (emailInput: string, passwordInput: string) => Promise<{ success: boolean; error?: string }>;
  register: (payload: RegisterPayload) => Promise<{ success: boolean; error?: string }>;
  resendConfirmation: (emailInput: string) => Promise<{ success: boolean; error?: string }>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const loadProfile = async (authUser: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null) => {
      if (!authUser) {
        if (mounted) setCurrentUser(null);
        return;
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, full_name, role, village, ward, avatar_path, phone')
        .eq('id', authUser.id)
        .single();

      if (error) {
        console.error('Failed to load user profile:', error.message);
        if (mounted) setCurrentUser(null);
        return;
      }

      const profile = data as {
        id: string;
        username: string;
        full_name: string;
        role: UserRole;
        village: string;
        ward: string | null;
        avatar_path: string | null;
        phone: string | null;
      };
      const avatar = profile.avatar_path
        ? profile.avatar_path.startsWith('http')
          ? profile.avatar_path
          : supabase.storage.from('avatars').getPublicUrl(profile.avatar_path).data.publicUrl
        : '';

      if (mounted) {
        setCurrentUser({
          id: profile.id,
          name: profile.full_name,
          username: profile.username,
          role: profile.role,
          village: profile.village,
          ward: profile.ward || undefined,
          avatar,
          hasCustomAvatar: Boolean(avatar),
          title: profile.role === 'admin' ? 'Village Council Admin' : 'Resident Villager',
          email: authUser.email,
          phone: profile.phone || undefined,
        });
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      void loadProfile(session?.user ?? null).finally(() => {
        if (mounted) setIsLoading(false);
      });
    }).catch((error: unknown) => {
      console.error('Failed to restore Supabase session:', error);
      if (mounted) setIsLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      void loadProfile(session?.user ?? null).finally(() => {
        if (mounted) setIsLoading(false);
      });
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = async (emailInput: string, passwordInput: string): Promise<{ success: boolean; error?: string }> => {
    const cleanEmail = emailInput.trim().toLowerCase();
    const cleanPass = passwordInput.trim();

    if (!cleanEmail) {
      return { success: false, error: 'Please enter your email address.' };
    }
    if (!cleanPass) {
      return { success: false, error: 'Please enter your password.' };
    }

    const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password: cleanPass });
    if (error) {
      const message = /email not confirmed/i.test(error.message)
        ? 'Please confirm your email address before signing in.'
        : error.message;
      return { success: false, error: message };
    }

    return { success: true };
  };

  const register = async (payload: RegisterPayload): Promise<{ success: boolean; error?: string }> => {
    const cleanUsername = payload.username.trim().toLowerCase();
    const cleanEmail = payload.email.trim().toLowerCase();
    const cleanName = payload.fullName.trim();
    const cleanPass = payload.password.trim();

    if (!cleanName) {
      return { success: false, error: 'Please enter your full name.' };
    }
    if (!cleanUsername) {
      return { success: false, error: 'Please choose a username.' };
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, error: 'Please enter a valid email address.' };
    }
    if (cleanUsername.length < 3) {
      return { success: false, error: 'Username must be at least 3 characters long.' };
    }
    if (!/^[a-z0-9_.]{3,30}$/.test(cleanUsername)) {
      return { success: false, error: 'Username can use lowercase letters, numbers, dots, and underscores only.' };
    }
    if (cleanPass.length < 8) {
      return { success: false, error: 'Password must be at least 8 characters long.' };
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: cleanPass,
      options: {
        emailRedirectTo: Linking.createURL('auth/callback', { scheme: 'villagesocialmedia' }),
        data: {
          username: cleanUsername,
          full_name: cleanName,
          village: payload.village.trim() || 'Chinnalapatti',
          ward: payload.ward?.trim() || null,
        },
      },
    });

    if (error) {
      let message = error.message;
      if (/email rate limit exceeded/i.test(message)) {
        message = 'Supabase has temporarily limited confirmation emails. Wait for the limit to reset or configure custom SMTP in Supabase Auth settings, then resend the confirmation email.';
      } else if (/duplicate key|unique constraint/i.test(message)) {
        message = `Username "${cleanUsername}" or this email is already in use.`;
      }
      return { success: false, error: message };
    }
    if (data.session) await supabase.auth.signOut();

    return { success: true };
  };

  const resendConfirmation = async (emailInput: string): Promise<{ success: boolean; error?: string }> => {
    const email = emailInput.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { success: false, error: 'Enter the email address you registered with.' };
    }
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: Linking.createURL('auth/callback', { scheme: 'villagesocialmedia' }) },
    });
    if (error) {
      const message = /email rate limit exceeded/i.test(error.message)
        ? 'Confirmation emails are still rate-limited. Configure custom SMTP in Supabase Auth settings or wait before trying again.'
        : error.message;
      return { success: false, error: message };
    }
    return { success: true };
  };

  const updateProfile = async (payload: UpdateProfilePayload): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser) {
      return { success: false, error: 'No user is currently signed in.' };
    }

    if (payload.username && payload.username.trim().toLowerCase() !== currentUser.username.toLowerCase()) {
      const username = payload.username.trim().toLowerCase();
      if (username.length < 3) return { success: false, error: 'Username must be at least 3 characters.' };
      const { data, error } = await supabase.from('profiles').select('id').eq('username', username).maybeSingle();
      if (error) return { success: false, error: error.message };
      if (data && data.id !== currentUser.id) return { success: false, error: `Username "${username}" is already taken.` };
    }

    if (payload.email && payload.email.trim().toLowerCase() !== currentUser.email?.toLowerCase()) {
      const { error } = await supabase.auth.updateUser({ email: payload.email.trim().toLowerCase() });
      if (error) return { success: false, error: error.message };
    }

    if (payload.newPassword) {
      if (payload.newPassword.length < 8) return { success: false, error: 'New password must be at least 8 characters.' };
      if (!currentUser.email) return { success: false, error: 'A verified email is required to change your password.' };
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: currentUser.email,
        password: payload.currentPassword || '',
      });
      if (verifyError) return { success: false, error: 'Current password does not match.' };
      const { error } = await supabase.auth.updateUser({ password: payload.newPassword.trim() });
      if (error) return { success: false, error: error.message };
    }

    const profileUpdate: Record<string, string | null> = { updated_at: new Date().toISOString() };
    if (payload.name !== undefined) profileUpdate.full_name = payload.name.trim();
    if (payload.username !== undefined) profileUpdate.username = payload.username.trim().toLowerCase();
    let uploadedAvatar = payload.avatar;
    if (payload.avatar && !/^https?:\/\//i.test(payload.avatar)) {
      try {
        const file = new ExpoFile(payload.avatar);
        if (!file.exists) return { success: false, error: 'The selected photo is no longer available. Please choose it again.' };
        const extension = file.extension.replace(/^\./, '') || 'jpg';
        const path = `${currentUser.id}/avatar-${Date.now()}.${extension}`;
        const { error } = await supabase.storage.from('avatars').upload(
          path,
          await file.bytes(),
          { contentType: file.type || 'image/jpeg' }
        );
        if (error) return { success: false, error: error.message };
        uploadedAvatar = path;
      } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : 'Profile photo upload failed.' };
      }
    }
    if (payload.avatar !== undefined) profileUpdate.avatar_path = uploadedAvatar || null;
    if (payload.ward !== undefined) profileUpdate.ward = payload.ward || null;
    if (payload.phone !== undefined) profileUpdate.phone = payload.phone || null;

    const { error } = await supabase.from('profiles').update(profileUpdate).eq('id', currentUser.id);
    if (error) return { success: false, error: error.code === '23505' ? 'That username is already taken.' : error.message };

    const { data: authData } = await supabase.auth.getUser();
    const updatedUser = { ...currentUser };
    if (payload.name !== undefined) updatedUser.name = payload.name.trim();
    if (payload.username !== undefined) updatedUser.username = payload.username.trim().toLowerCase();
    if (payload.avatar !== undefined) {
      updatedUser.avatar = uploadedAvatar
        ? uploadedAvatar.startsWith('http')
          ? uploadedAvatar
          : supabase.storage.from('avatars').getPublicUrl(uploadedAvatar).data.publicUrl
        : '';
      updatedUser.hasCustomAvatar = Boolean(uploadedAvatar);
    }
    if (payload.ward !== undefined) updatedUser.ward = payload.ward;
    if (payload.phone !== undefined) updatedUser.phone = payload.phone;
    updatedUser.email = authData.user?.email;
    setCurrentUser(updatedUser);

    return { success: true };
  };

  const logout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) console.error('Failed to sign out:', error.message);
    setCurrentUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isAdmin: currentUser?.role === 'admin',
        usesSupabase: true,
        login,
        register,
        resendConfirmation,
        updateProfile,
        logout,
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

