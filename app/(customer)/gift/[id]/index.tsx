import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { MapPin, Ticket } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/src/components/Badge';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { EmptyState } from '@/src/components/EmptyState';
import { FlowHeader } from '@/src/components/FlowHeader';
import { GiftSkeleton } from '@/src/components/Skeleton';
import { Money } from '@/src/components/Money';
import { PhotoHero } from '@/src/components/PhotoHero';
import { Screen } from '@/src/components/Screen';
import { formatDate } from '@/src/lib/time';
import { formatMoney } from '@/src/lib/money';
import { offerPhoto } from '@/src/lib/category-art';
import {
  offerBusinessId,
  offerBusinessName,
  offerImage,
  offerIsFixedAmount,
  offerKindLabelKey,
  offerPackages,
  offerStartingPriceMinor,
  offerSavingMinor,
  offerTitle,
} from '@/src/lib/catalog';
import { getOffer, peekOffer } from '@/src/lib/data';
import { useAuth } from '@/src/lib/auth';
import { pushOnce } from '@/src/lib/navigation';
import { useThemeRefresh } from '@/src/lib/theme';
import { useGiftDraft } from '@/src/lib/gift-draft';
import { isSessionOffer } from '@/src/lib/sessions';
import type { Offer } from '@/src/lib/types';
import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '@/src/theme';

export default function GiftDetailScreen() {
  useThemeRefresh();
  const { t, i18n } = useTranslation();
  const { id, title: paramTitle } = useLocalSearchParams<{ id: string; title?: string }>();
  const { user } = useAuth();
  const { beginCompose } = useGiftDraft();
  const [offer, setOffer] = useState<Offer | null>(() => (id ? peekOffer(id) : null));
  const [loading, setLoading] = useState(Boolean(id) && !offer);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    if (!id) return;
    getOffer(id)
      .then((data) => active && data && setOffer(data))
      .catch(() => active && !peekOffer(id) && setError(true))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  // The route and the cache usually know the title before the network does.
  const headerTitle = offer ? offerTitle(offer, i18n.language) : paramTitle ?? t('gift.detailsTitle');

  if (loading) {
    return (
      <Screen>
        <FlowHeader
          title={headerTitle}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/(customer)/(tabs)'))}
        />
        <GiftSkeleton />
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen>
        <FlowHeader
          title={headerTitle}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/(customer)/(tabs)'))}
        />
        <EmptyState
          title={t('states.error.title')}
          body={t('states.error.body')}
          icon="warning"
          tone="pink"
        />
        <Button label={t('common.retry')} onPress={() => router.replace(`/(customer)/gift/${id}`)} />
      </Screen>
    );
  }

  if (!offer) {
    return (
      <Screen>
        <FlowHeader
          title={headerTitle}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/(customer)/(tabs)'))}
        />
        <EmptyState
          title={t('states.not-found.title')}
          body={t('states.not-found.body')}
          icon="warning"
          tone="lavender"
        />
      </Screen>
    );
  }

  const title = offerTitle(offer, i18n.language);
  const packages = offerPackages(offer);
  const isExperience = offer.fulfilment_type === 'experience';
  const isBundle = offer.product_kind === 'bundle';
  const kindLabel = t(offerKindLabelKey(offer));
  const savingMinor = offerSavingMinor(offer);
  const bundleQuantity = offer.bundle_quantity ?? 0;
  const bundlePrice = offer.bundle_price_minor ?? offerStartingPriceMinor(offer);
  const regularTotal = (offer.unit_price_minor ?? 0) * bundleQuantity;
  const lang = i18n.language === 'ar' ? 'ar' : 'en';

  // Self-purchase is a first-class choice, not a toggle buried inside the
  // design step: the card opens straight into the buyer's wallet when that is
  // what they asked for.
  function startGift(forSelf = false) {
    if (!offer) return;
    if (!user) {
      router.push('/(auth)/login');
      return;
    }
    beginCompose({
      offerId: offer.id,
      variantId: null,
      buyForSelf: forSelf,
      amountMinor: isExperience
        ? 0
        : offerIsFixedAmount(offer)
          ? offer.min_amount_minor
          : offer.preset_amounts_minor[1] ?? offer.min_amount_minor,
    });
    router.push({
      pathname: '/(customer)/gift/[id]/design',
      params: { id: offer.id, intent: forSelf ? 'self' : 'gift' },
    });
  }

  return (
    <Screen edges={[]} contentStyle={styles.bleed} style={styles.canvas} hideBlobs>
      {/* The photo runs to the top edge, as in the reference. */}
      <PhotoHero
        image={offerPhoto(offer) ?? offerImage(offer)}
        height={300}
        bleed
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(customer)/(tabs)'))}
      />

      {/* A white sheet with a soft top corner carries the details over the photo. */}
      <View style={styles.sheet}>
      <View style={styles.identity}>
        <Text style={styles.title}>{title}</Text>
        <Pressable
          onPress={() => {
            const businessId = offerBusinessId(offer);
            if (businessId) pushOnce(`/(customer)/business/${businessId}`);
          }}
          accessibilityRole="button"
          accessibilityLabel={offerBusinessName(offer, title)}
          hitSlop={6}
          style={styles.vendorPress}
        >
          <Text style={styles.vendor}>{offerBusinessName(offer, title)}</Text>
        </Pressable>
      </View>

      <View style={styles.priceRow}>
        <View style={styles.priceCopy}>
          {isBundle && regularTotal > bundlePrice ? (
            <Text style={styles.regularPrice}>{formatMoney(regularTotal, lang)}</Text>
          ) : null}
          <Money minor={bundlePrice} style={styles.amount} />
        </View>
        {isBundle && (offer.savings_percent ?? 0) > 0 ? (
          <Badge
            label={t('gift.savePercent', { percent: Math.round(offer.savings_percent ?? 0) })}
            tone="success"
          />
        ) : (
          <Badge label={kindLabel} tone="primary" />
        )}
      </View>

      <View style={styles.metaRow}>
        <View style={styles.metaPill}>
          <Ticket size={13} color={colors.ink} />
          <Text style={styles.metaText}>
            {offer.valid_until
              ? t('gift.validUntil', { date: formatDate(offer.valid_until, i18n.language) })
              : t('gift.noExpiry')}
          </Text>
        </View>
        {offer.location ? (
          <View style={styles.metaPill}>
            <MapPin size={13} color={colors.ink} />
            <Text style={styles.metaText} numberOfLines={1}>
              {offer.location}
            </Text>
          </View>
        ) : null}
      </View>

      {isBundle || isSessionOffer(offer) ? (
        <Card tone="teal" style={styles.section}>
          {isBundle ? (
            <>
              <Text style={styles.sectionTitle}>{t('business.youSave')}</Text>
              <Text style={styles.body}>
                {t('gift.bundleNote', { count: bundleQuantity })}
                {bundleQuantity > 0
                  ? ` · ${t('gift.perUse', {
                      amount: formatMoney(Math.round(bundlePrice / bundleQuantity), lang),
                    })}`
                  : ''}
              </Text>
              {savingMinor > 0 ? (
                <Text style={styles.body}>
                  {t('gift.bundleSavingsLine', { amount: formatMoney(savingMinor, lang) })}
                </Text>
              ) : null}
            </>
          ) : null}
          {isSessionOffer(offer) ? (
            <Text style={styles.body}>
              {t('sessions.offerNote', {
                count: packages[0]?.session_count ?? offer.session_count ?? 1,
              })}
            </Text>
          ) : null}
        </Card>
      ) : null}

      {isExperience && packages.length > 0 ? (
        <Text style={styles.packageCount}>
          {t('gift.packagesAvailable', { count: packages.length })}
        </Text>
      ) : null}

      {/* One details card instead of a stack of look-alike boxes. */}
      <Card style={styles.section}>
        <Text style={styles.sectionTitle}>{t('gift.about')}</Text>
        <Text style={styles.body}>{offer.description}</Text>

        <View style={styles.divider} />
        <Text style={styles.sectionTitle}>{t('gift.howItWorksTitle')}</Text>
        <Text style={styles.body}>{t('gift.howItWorksBody')}</Text>

        {offer.redemption_instructions ? (
          <>
            <View style={styles.divider} />
            <Text style={styles.sectionTitle}>{t('gift.redemption')}</Text>
            <Text style={styles.body}>{offer.redemption_instructions}</Text>
          </>
        ) : null}

        {offer.terms_and_conditions ? (
          <>
            <View style={styles.divider} />
            <Text style={styles.sectionTitle}>{t('gift.terms')}</Text>
            <Text style={styles.body}>{offer.terms_and_conditions}</Text>
          </>
        ) : null}

        <View style={styles.linkRow}>
          <Pressable
            onPress={() => router.push(`/(customer)/gift/${offer.id}/terms`)}
            accessibilityRole="button"
            hitSlop={6}
          >
            <Text style={styles.link}>{t('gift.terms')}</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push(`/(customer)/gift/${offer.id}/redemption`)}
            accessibilityRole="button"
            hitSlop={6}
          >
            <Text style={styles.link}>{t('gift.redemption')}</Text>
          </Pressable>
        </View>
      </Card>

      <Button label={t('gift.addToWallet')} onPress={() => startGift(true)} />
      <Button
        label={t('gift.sendAsGift')}
        variant="secondary"
        onPress={() => startGift(false)}
      />
      </View>
    </Screen>
  );
}

const styles = themedStyles(() => ({
  // Full-bleed hero: the screen drops its padding so the photo reaches the edges.
  // The canvas is the sheet's white too, so the bottom overscroll stays white.
  canvas: { backgroundColor: colors.surface },
  bleed: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0, flexGrow: 1 },
  sheet: {
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    marginTop: -radii.xl,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  identity: { gap: 2, marginTop: -spacing.xs },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: fontSizes.xxl,
    color: colors.text,
    letterSpacing: -0.4,
  },
  vendorPress: { alignSelf: 'flex-start' },
  vendor: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.sm,
    color: colors.tealDark,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  priceCopy: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  regularPrice: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.md,
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  amount: { fontSize: fontSizes.display - 8, color: colors.text },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  metaText: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.xs,
    color: colors.text,
  },
  section: { gap: spacing.sm },
  sectionTitle: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.lg,
    color: colors.text,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.md,
    color: colors.textMuted,
    lineHeight: 21,
  },
  packageCount: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
  },
  sessionNote: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sessionNoteText: { flex: 1, fontSize: fontSizes.sm, color: colors.text, lineHeight: 19 },
  divider: { height: 1, backgroundColor: colors.border, opacity: 0.6, marginVertical: spacing.xs },
  linkRow: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.xs },
  link: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.sm,
    color: colors.tealDark,
    textDecorationLine: 'underline',
  },
}));
