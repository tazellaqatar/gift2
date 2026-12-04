// src/components/PhotoHero.tsx
import React from 'react';
import { Image } from 'expo-image';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { colors, radii, spacing, themedStyles } from '../theme';

interface PhotoHeroProps {
  /** Business banner, best offer image or bundled category photograph. */
  image?: string | number | null;
  height?: number;
  onBack?: () => void;
  /** Top-right slot, e.g. a save button. */
  right?: React.ReactNode;
  /** Rendered below the photo, e.g. the business logo overlapping it. */
  children?: React.ReactNode;
  /** Edge-to-edge photo that reaches the top of the screen, under the status bar. */
  bleed?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * The blueprint's full-bleed photo header: the picture with the round back
 * button laid over it, still inside the app's 2px ink sticker frame.
 */
export function PhotoHero({
  image,
  height = 210,
  onBack,
  right,
  children,
  bleed = false,
  style,
}: PhotoHeroProps) {
  const { i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const rtl = i18n.language === 'ar';
  const Arrow = rtl ? ArrowRight : ArrowLeft;

  return (
    <View style={[bleed ? styles.frameBleed : styles.frame, style]}>
      <View style={styles.surface}>
        <View
          style={[
            bleed ? styles.photoBleed : styles.photo,
            { height, backgroundColor: colors.lavenderTint },
          ]}
        >
          {image ? (
            <Image
              source={image}
              style={styles.image}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={180}
            />
          ) : null}
        </View>
        <View style={[styles.topRow, bleed && { top: insets.top + spacing.sm }]}>
          <Pressable
            onPress={
              onBack ??
              (() => (router.canGoBack() ? router.back() : router.replace('/(customer)/(tabs)')))
            }
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={8}
            style={({ pressed }) => [styles.circleButton, pressed && styles.pressed]}
          >
            <Arrow size={20} color={colors.ink} strokeWidth={2.4} />
          </Pressable>
          {right ? <View>{right}</View> : <View />}
        </View>
      </View>
      {children}
    </View>
  );
}

const styles = themedStyles(() => ({
  frame: { gap: spacing.md },
  frameBleed: { gap: 0 },
  surface: { position: 'relative' },
  photo: {
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  // The reference opens on a photo that runs to every edge, so the top of the
  // page has no sticker border and no rounded corners.
  photoBleed: { borderRadius: 0, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  topRow: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  circleButton: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
}));
