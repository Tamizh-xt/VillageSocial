import React, { useEffect, useState } from 'react';
import { AppState, Text, TextProps } from 'react-native';
import { getServerNow } from '@/lib/supabase';

function formatRelativeTime(timestamp: string, now: number) {
  const createdAt = new Date(timestamp).getTime();
  if (!Number.isFinite(createdAt)) return timestamp;

  const elapsedSeconds = Math.max(0, Math.floor((now - createdAt) / 1000));
  if (elapsedSeconds < 60) return 'Just now';

  const elapsedMinutes = Math.floor(elapsedSeconds / 60);
  if (elapsedMinutes < 60) return `${elapsedMinutes}m ago`;

  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) return `${elapsedHours}h ago`;

  const elapsedDays = Math.floor(elapsedHours / 24);
  if (elapsedDays < 7) return `${elapsedDays}d ago`;

  const elapsedWeeks = Math.floor(elapsedDays / 7);
  if (elapsedWeeks < 5) return `${elapsedWeeks}w ago`;

  return new Date(createdAt).toLocaleDateString();
}

export function RelativeTimeText({ timestamp, ...textProps }: TextProps & { timestamp: string }) {
  const [now, setNow] = useState(() => getServerNow());

  useEffect(() => {
    const refreshNow = () => setNow(getServerNow());
    const intervalId = setInterval(refreshNow, 15_000);
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshNow();
    });

    return () => {
      clearInterval(intervalId);
      appStateSubscription.remove();
    };
  }, []);

  return <Text {...textProps}>{formatRelativeTime(timestamp, now)}</Text>;
}