import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { VillageTheme } from '@/constants/theme';

interface VillageLogoProps {
  size?: 'small' | 'medium' | 'large';
  showSubtitle?: boolean;
}

export function VillageLogo({ size = 'medium', showSubtitle = true }: VillageLogoProps) {
  const iconSize = size === 'small' ? 24 : size === 'medium' ? 36 : 56;
  const containerSize = size === 'small' ? 40 : size === 'medium' ? 56 : 84;
  const titleSize = size === 'small' ? 16 : size === 'medium' ? 20 : 26;

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.iconContainer,
          {
            width: containerSize,
            height: containerSize,
            borderRadius: containerSize / 2,
          },
        ]}
      >
        <Ionicons name="leaf" size={iconSize * 0.75} color="#FFFFFF" style={styles.iconLeaf} />
        <Ionicons name="home" size={iconSize * 0.55} color="#FDE047" style={styles.iconHome} />
      </View>
      <View style={styles.textContainer}>
        <Text style={[styles.title, { fontSize: titleSize }]}>
          Village <Text style={styles.titleAccent}>Social</Text>
        </Text>
        {showSubtitle && (
          <Text style={styles.subtitle}>
            Rural Voice & Governance Platform
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconContainer: {
    backgroundColor: VillageTheme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    shadowColor: VillageTheme.colors.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
    borderWidth: 2,
    borderColor: '#86EFAC',
  },
  iconLeaf: {
    position: 'absolute',
    top: 4,
  },
  iconHome: {
    position: 'absolute',
    bottom: 4,
  },
  textContainer: {
    justifyContent: 'center',
  },
  title: {
    fontWeight: '800',
    color: VillageTheme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  titleAccent: {
    color: VillageTheme.colors.primary,
  },
  subtitle: {
    fontSize: 12,
    color: VillageTheme.colors.textMuted,
    fontWeight: '500',
    marginTop: 1,
  },
});
