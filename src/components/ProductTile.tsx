// src/components/ProductTile.tsx
import React from 'react';
import { Image } from 'expo-image';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import {
  offerImage,
  offerKindLabelKey,
  offerSavingPercent,
  offerStartingPriceMinor,
  offerTitle,
  offerTone,
} from '../lib/catalog';
import { offerPhoto } from '../lib/category-art';
import { formatMoney } from '../lib/money';
import type { AccentTone, Offer } from '../lib/types';
import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '../theme';
import { Glyph } from './Glyph';
import { Money } from './Money';

const ART: Record<AccentTone, string> = {
  get teal() { return colors.teal; },
  get pink() { return colors.pink; },
  get lavender() { return colors.lavender; },
  get gold() { return colors.gold; },
  get sky() { return colors.sky; },
};

interface ProductTileProps {
  offer: Offer;
  onPress: () => void;
  /** The blueprint's "+" — the same product page, one tap sooner. */
  onAdd?: () => void;
  addLabel?: string;
  /** Fixed width for carousels; omit to fill the grid cell. */
  width?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * The two-up product card from the blueprint: photograph with a saving tag,
 * the title, the pay/get value and the price with its "+" button.
 */
export function ProductTile({ offer, onPress, onAdd, addLabel, width, style }: ProductTileProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const title = offerTitle(offer, i18n.language);
  const tone = offerTone(offer) as AccentTone;
  const photo = offerPhoto(offer) ?? offerImage(offer);
  const percent = offerSavingPercent(offer);
  const price = offer.bundle_price_minor ?? offerStartingPriceMinor(offer);
  const quantity = offer.bundle_quantity ?? 0;
  const regularTotal = (offer.unit_price_minor ?? 0) * quantity;
  const payGet =
    offer.product_kind === 'bundle' && regularTotal > price
      ? t('discovery.payGet', {
          pay: formatMoney(price, lang),
          get: formatMoney(regularTotal, lang),
        })
      : null;
  const badge =
    percent > 0
      ? t('discovery.saveAtBadge', { percent })
      : t(offerKindLabelKey(offer));

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.wrap,
        width !== undefined && { width, flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
        pressed && styles.pressed,
        style,
      ]}
    >
      <View style={styles.edge}>
        <View style={styles.surface}>
          <View style={[styles.art, { backgroundColor: ART[tone] ?? ART.teal }]}>
            {photo ? (
              <Image
                source={photo}
                style={styles.photo}
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={140}
              />
            ) : (
              <Glyph name={offer.icon} size={34} color={colors.ink} strokeWidth={2} />
            )}
            <View style={styles.tag}>
              <Text style={styles.tagText} numberOfLines={1}>
                {badge}
              </Text>
            </View>
          </View>
          <View style={styles.body}>
            <Text style={styles.title} numberOfLines={2}>
              {title}
            </Text>
            {payGet ? (
              <Text style={styles.payGet} numberOfLines={1}>
                {payGet}
              </Text>
            ) : null}
            <View style={styles.footer}>
              <Money minor={price} style={styles.amount} />
              {onAdd ? (
                <Pressable
                  onPress={(event) => {
                    event.stopPropagation();
                    onAdd();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={addLabel ?? t('discovery.quickAdd')}
                  hitSlop={8}
                  style={({ pressed }) => [styles.plus, pressed && styles.pressed]}
                >
                  <Plus size={16} color={colors.ink} strokeWidth={2.6} />
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = themedStyles(() => ({
  // Two per row in a wrapping grid; flex: 1 put every card on one line.
  wrap: { flexGrow: 0, flexShrink: 0, flexBasis: '47%' },
  edge: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.borderSoft,
    paddingBottom: 3,
  },
  surface: {
    flex: 1,
    borderRadius: radii.lg - 2,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  art: {
    height: 104,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
    overflow: 'hidden',
  },
  photo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  tag: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    maxWidth: '86%',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  tagText: {
    fontFamily: fonts.extrabold,
    fontSize: fontSizes.xs,
    color: colors.ink,
  },
  body: { padding: spacing.sm + 2, gap: 2, flex: 1 },
  title: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.sm,
    color: colors.text,
    lineHeight: 18,
  },
  payGet: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
  },
  footer: {
    marginTop: 'auto',
    paddingTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  amount: { fontSize: fontSizes.md, color: colors.text },
  plus: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.9, transform: [{ translateY: 2 }] },
}));
