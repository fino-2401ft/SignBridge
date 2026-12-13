import React, { useEffect, useState } from 'react';
import { Image, ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ILLUSTRATIONS } from '../../assets/illustrations';

export const PRESET_AVATARS: readonly {
  key: string;
  label: string;
  source: ImageSourcePropType;
}[] = [
  { key: 'preset:hero', label: 'Signer', source: ILLUSTRATIONS.homeHeroAsl },
  { key: 'preset:coffee', label: 'Cafe', source: ILLUSTRATIONS.roleplayCoffee },
  { key: 'preset:colors', label: 'Palette', source: ILLUSTRATIONS.roleplayColors },
  { key: 'preset:studio', label: 'Studio', source: ILLUSTRATIONS.studioHub },
];

export function isValidHttpImageUri(uri?: string | null): uri is string {
  return Boolean(uri && /^https?:\/\//i.test(uri.trim()));
}

export function isValidAvatarImageUri(uri?: string | null): uri is string {
  if (!uri) return false;
  const trimmed = uri.trim();
  return (
    /^https?:\/\//i.test(trimmed) ||
    /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(trimmed)
  );
}

export function getPresetAvatarSource(uri?: string | null): ImageSourcePropType | null {
  if (!uri) return null;
  const match = PRESET_AVATARS.find((p) => p.key === uri.trim());
  return match?.source ?? null;
}

export function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

interface UserAvatarProps {
  photoURL?: string | null;
  fallbackPhotoURL?: string | null;
  displayName?: string | null;
  size: number;
  ringWidth?: number;
  ringColors?: [string, string];
  fontSize?: number;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  photoURL,
  fallbackPhotoURL,
  displayName = 'ASL Explorer',
  size,
  ringWidth = 2.5,
  ringColors = ['#2DC7FF', '#0284C7'],
  fontSize,
}) => {
  const [imageError, setImageError] = useState(false);

  const primaryPreset = getPresetAvatarSource(photoURL);
  const secondaryPreset = getPresetAvatarSource(fallbackPhotoURL);
  const resolvedPreset = primaryPreset ?? secondaryPreset;

  const resolvedHttpUri = isValidAvatarImageUri(photoURL)
    ? photoURL.trim()
    : isValidAvatarImageUri(fallbackPhotoURL)
      ? fallbackPhotoURL.trim()
      : null;

  useEffect(() => {
    setImageError(false);
  }, [photoURL, fallbackPhotoURL]);

  const innerSize = Math.max(16, size - ringWidth * 2);
  const computedFontSize = fontSize ?? Math.max(10, Math.round(innerSize * 0.34));
  const initials = getUserInitials(displayName || 'SB');

  const content = resolvedPreset ? (
    <Image
      source={resolvedPreset}
      style={{ width: innerSize, height: innerSize, borderRadius: innerSize / 2 }}
      resizeMode="cover"
    />
  ) : resolvedHttpUri && !imageError ? (
    <Image
      source={{ uri: resolvedHttpUri }}
      style={{ width: innerSize, height: innerSize, borderRadius: innerSize / 2 }}
      onError={() => setImageError(true)}
    />
  ) : (
    <LinearGradient
      colors={['#E0F2FE', '#BAE6FD']}
      style={[
        styles.initialsBox,
        { width: innerSize, height: innerSize, borderRadius: innerSize / 2 },
      ]}
    >
      <Text style={[styles.initialsText, { fontSize: computedFontSize }]}>{initials}</Text>
    </LinearGradient>
  );

  if (ringWidth <= 0) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: 'hidden',
          backgroundColor: '#E0F2FE',
        }}
      >
        {content}
      </View>
    );
  }

  return (
    <LinearGradient
      colors={ringColors}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <View
        style={{
          width: innerSize,
          height: innerSize,
          borderRadius: innerSize / 2,
          overflow: 'hidden',
          backgroundColor: '#FFFFFF',
        }}
      >
        {content}
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  initialsBox: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  initialsText: {
    fontWeight: '800',
    color: '#0284C7',
  },
});
