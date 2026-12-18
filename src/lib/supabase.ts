import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL
  ?.trim()
  .replace(/\/rest\/v1\/?$/, '')
  .replace(/\/$/, '');
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

let serverClockOffsetMs = 0;

const fetchWithServerClock: typeof fetch = async (input, init) => {
  const response = await fetch(input, init);
  const serverDate = response.headers.get('Date');
  if (serverDate) {
    const serverTime = Date.parse(serverDate);
    if (Number.isFinite(serverTime)) serverClockOffsetMs = serverTime - Date.now();
  }
  return response;
};

export function getServerNow() {
  return Date.now() + serverClockOffsetMs;
}

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Supabase URL and anon key must be configured in the Expo environment.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: { fetch: fetchWithServerClock },
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});