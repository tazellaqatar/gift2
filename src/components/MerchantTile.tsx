// src/components/MerchantTile.tsx
import React, { useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { CreditCard, Store } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import type { MarketplaceBusiness } from '../lib/types';
import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '../theme';

const TONES = ['teal', 'pink', 'lavender', 'gold', 'sky'] as const;

interface MerchantTileProps {
  business: MarketplaceBusiness;
  index?: number;
  onPress: () => void;
  /** Fixed width for a wrapping grid; omit to share the row. */
  width?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * The merchant card: the whole tile is the brand's panel, in the reference's
 * full-card style (a colour field, a centred white emblem and a small mark in
 * the corner), with the name on a white band at the bottom. A business with a
 * missing or broken logo still shows its initial, so the card is never blank.
 */
export function MerchantTile({ business, index = 0, onPress, width, style }: MerchantTileProps) {
  const { t } = useTranslation();
  const tone = colors[TONES[index % TONES.length]];
  const [logoFailed, setLogoFailed] = useState(false);
  const [cardFailed, setCardFailed] = useState(false);
  const showLogo = Boolean(business.logo_url) && !logoFailed;
  // A business that uploaded its own tile artwork gets it full-bleed instead
  // of the colour field; anything broken falls back to the default card.
  const showCard = Boolean(business.card_image_url) && !cardFailed;
  const initial = business.name.trim().charAt(0).toUpperCase() || '•';
  const KindIcon = business.business_kind === 'partner' ? CreditCard : Store;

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
        <View
          style={[
            styles.card,
            showCard && styles.cardArt,
            { backgroundColor: showCard ? colors.surfaceAlt : tone },
          ]}
        >
          {showCard ? (
            // Full-bleed card artwork: a landscape frame matched to the
            // uploaded art, so it fills the card with almost no cropping.
            <View style={styles.cardImageWrap}>
              <Image
                source={business.card_image_url}
                style={styles.cardImage}
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={140}
                onError={() => setCardFailed(true)}
              />
            </View>
          ) : (
            <>
              <View pointerEvents="none" style={styles.waveBack} />
              <View pointerEvents="none" style={styles.waveFront} />
              <View style={styles.art}>
                <View style={styles.plate}>
                  {showLogo ? (
                    <Image
                      source={business.logo_url}
                      style={styles.logo}
                      contentFit="contain"
                      cachePolicy="memory-disk"
                      transition={120}
                      onError={() => setLogoFailed(true)}
                    />
                  ) : (
                    <Text style={styles.monogram} numberOfLines={1}>
                      {initial}
                    </Text>
                  )}
                </View>
              </View>
              <View style={styles.kind}>
                <KindIcon size={14} color={colors.ink} strokeWidth={2.2} />
              </View>
            </>
          )}
          <View style={styles.footer}>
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
  // A wrapping grid gets two per row; a shared flex put every tile on one line.
  wrap: { flexGrow: 0, flexShrink: 0, flexBasis: '47%' },
  // Sticker frame with no lip: the border hugs the card on every side.
  edge: {
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  card: {
    borderRadius: radii.lg - 2,
    overflow: 'hidden',
    minHeight: 156,
    justifyContent: 'flex-end',
  },
  cardImageWrap: { flex: 1, width: '100%', minHeight: 96, overflow: 'hidden' },
  cardImage: { width: '100%', height: '100%' },
  // Artwork mode: the image absorbs any extra row height, so no strip is left
  // uncovered when the grid stretches the card.
  cardArt: { minHeight: 156 },
  // Two pale arcs, so the colour field has the reference's soft wave rather
  // than reading as a flat block.
  waveBack: {
    position: 'absolute',
    top: -84,
    right: -66,
    width: 196,
    height: 196,
    borderRadius: 98,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  waveFront: {
    position: 'absolute',
    top: 22,
    left: -76,
    width: 158,
    height: 158,
    borderRadius: 79,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  kind: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  art: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
  },
  plate: {
    width: 68,
    height: 68,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.sm,
  },
  logo: { width: '100%', height: '100%' },
  monogram: {
    fontFamily: fonts.black,
    fontSize: 30,
    color: colors.ink,
  },
  footer: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.sm,
    gap: 1,
  },
  name: { fontFamily: fonts.bold, fontSize: fontSizes.sm, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: fontSizes.xs, color: colors.textMuted },
  pressed: { opacity: 0.92, transform: [{ translateY: 2 }] },
}));
