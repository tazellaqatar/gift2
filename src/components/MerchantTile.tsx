// src/components/MerchantTile.tsx
import React from 'react';
import { Image } from 'expo-image';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { MarketplaceBusiness } from '../lib/types';
import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '../theme';

const TONES = [colors.teal, colors.pink, colors.lavender, colors.gold, colors.sky] as const;

interface MerchantTileProps {
  business: MarketplaceBusiness;
  index?: number;
  onPress: () => void;
  /** Fixed width for a wrapping grid; omit to share the row. */
  width?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * The two-up merchant card from the blueprint's "Top Merchants": the brand on
 * its own coloured panel, with the name and card count underneath.
 */
export function MerchantTile({ business, index = 0, onPress, width, style }: MerchantTileProps) {
  const { t } = useTranslation();
  const tone = TONES[index % TONES.length];

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={business.name}
      style={({ pressed }) => [
        styles.wrap,
        width !== undefined && { width, flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
        pressed && styles.pressed,
        style,
      ]}
    >
      <View style={styles.edge}>
        <View style={styles.surface}>
          <View style={[styles.art, { backgroundColor: tone }]}>
            {business.logo_url ? (
              <View style={styles.logoPlate}>
                <Image
                  source={business.logo_url}
                  style={styles.logo}
                  contentFit="contain"
                  cachePolicy="memory-disk"
                  transition={120}
                />
              </View>
            ) : (
              <Text style={styles.monogram} numberOfLines={2}>
                {business.name}
              </Text>
            )}
          </View>
          <View style={styles.body}>
            <Text style={styles.name} numberOfLines={1}>
              {business.name}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              {business.gift_count === 1
                ? t('business.oneGift')
                : t('business.manyGifts', { count: business.gift_count })}
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = themedStyles(() => ({
  // A wrapping grid gets two per row; flex: 1 used to put every tile on one
  // line, which squeezed the names into unreadable slivers.
  wrap: { flexGrow: 0, flexShrink: 0, flexBasis: '47%' },
  edge: {
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.border,
    paddingBottom: 5,
  },
  surface: {
    borderRadius: radii.lg - 2,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  art: {
    height: 92,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: colors.border,
    padding: spacing.sm,
  },
  logoPlate: {
    width: 62,
    height: 62,
    borderRadius: radii.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: { width: 44, height: 44 },
  monogram: {
    fontFamily: fonts.extrabold,
    fontSize: fontSizes.lg,
    color: colors.textOnAccent,
    textAlign: 'center',
  },
  body: { padding: spacing.sm, gap: 0 },
  name: { fontFamily: fonts.bold, fontSize: fontSizes.sm, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: fontSizes.xs, color: colors.textMuted },
  pressed: { opacity: 0.9, transform: [{ translateY: 2 }] },
}));
