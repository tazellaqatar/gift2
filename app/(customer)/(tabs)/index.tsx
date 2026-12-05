// app/(customer)/(tabs)/index.tsx
// Home, built from the wallet-first blueprint: the wordmark, a good morning,
// the search bar, the wallet, circular categories, featured offers and the
// businesses around you. Everything for sale also lives on Explore; this page
// opens with what the customer already has.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Bell, Gift, Heart, Wallet } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { AnnouncementBanner } from '@/src/components/AnnouncementBanner';
import { Avatar } from '@/src/components/Avatar';
import { BasketPickerModal } from '@/src/components/BasketPickerModal';
import { Badge } from '@/src/components/Badge';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { CategoryCircle } from '@/src/components/CategoryCircle';
import { GiftingBand } from '@/src/components/DiscoveryCards';
import { MerchantTile } from '@/src/components/MerchantTile';
import { Money } from '@/src/components/Money';
import { ProductTile } from '@/src/components/ProductTile';
import { Screen } from '@/src/components/Screen';
import { SearchBar } from '@/src/components/SearchBar';
import { SectionHeader } from '@/src/components/SectionHeader';
import { sectionsForPage, useAppConfig, type HomeSectionKey } from '@/src/lib/app-config';
import { useThemeRefresh } from '@/src/lib/theme';
import { useAuth } from '@/src/lib/auth';
import { basketTotal, useBaskets } from '@/src/lib/baskets';
import { offerSavingPercent, offerStartingPriceMinor, offerTitle } from '@/src/lib/catalog';
import { useCards } from '@/src/lib/cards';
import {
  categoryLabel,
  countUnreadNotifications,
  listActiveOffers,
  listAppCategories,
  listMarketplaceBusinesses,
  peekAppCategories,
  peekBusinesses,
  peekOffers,
  type AppCategory,
} from '@/src/lib/data';
import { isGiftWaiting } from '@/src/lib/delivery';
import { formatMoney } from '@/src/lib/money';
import { businessHref, giftHref, pushOnce } from '@/src/lib/navigation';
import { isSessionCard } from '@/src/lib/sessions';
import { countExpiringSoon } from '@/src/lib/wallet';
import { hasSeenTutorial } from '@/src/lib/tutorial';
import type { MarketplaceBusiness, Offer } from '@/src/lib/types';
import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '@/src/theme';

const FEATURED_LIMIT = 6;
const BUSINESS_LIMIT = 4;
/** Two offer cards are visible at once; the rest are a swipe away. Three
 *  squeezed the title, price and add button past readability. */
const OFFERS_PER_VIEW = 2;


export default function HomeScreen() {
  useThemeRefresh();
  const { t, i18n } = useTranslation();
  const { width: windowWidth } = useWindowDimensions();
  const { user } = useAuth();
  const { activeBasket, baskets } = useBaskets();
  const { usableCards, savedTotal } = useCards();
  const { config, refresh: refreshConfig } = useAppConfig();
  const [unread, setUnread] = useState(0);
  const [offers, setOffers] = useState<Offer[]>(() => peekOffers());
  const [businesses, setBusinesses] = useState<MarketplaceBusiness[]>(() => peekBusinesses());
  const [categories, setCategories] = useState<AppCategory[]>(() => peekAppCategories());
  const [pickerOffer, setPickerOffer] = useState<Offer | null>(null);
  const tutorialPrompted = useRef(false);

  // A first-time customer gets the tour once, just like a new dashboard
  // account. Finishing or skipping it stores the flag so it does not reopen.
  useEffect(() => {
    let active = true;
    hasSeenTutorial().then((seen) => {
      if (!active || seen || tutorialPrompted.current) return;
      tutorialPrompted.current = true;
      router.push('/(customer)/tutorial');
    });
    return () => {
      active = false;
    };
  }, []);

  // The home shelves are loaded once and refreshed whenever the tab is focused,
  // so a new offer or business shows up without a restart.
  useEffect(() => {
    let active = true;
    Promise.all([listActiveOffers(), listMarketplaceBusinesses(), listAppCategories()])
      .then(([offerRows, businessRows, categoryRows]) => {
        if (!active) return;
        setOffers(offerRows);
        setBusinesses(businessRows);
        setCategories(categoryRows);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const name = (user?.user_metadata?.full_name as string | undefined)?.split(' ')[0];

  // The badge follows the real notification count, so it stays in step with
  // anything marked as read in the notification centre.
  useFocusEffect(
    useCallback(() => {
      if (user) {
        countUnreadNotifications()
          .then(setUnread)
          .catch(() => setUnread(0));
      } else {
        setUnread(0);
      }
      // Admin merchandising changes are picked up whenever the tab is focused.
      void refreshConfig();
    }, [refreshConfig, user]),
  );

  const walletReady = useMemo(
    () => usableCards.filter((card) => !isGiftWaiting(card) && !isSessionCard(card)),
    [usableCards],
  );
  const expiringSoon = useMemo(() => countExpiringSoon(walletReady), [walletReady]);

  const homeCategories = useMemo(
    () => categories.filter((row) => row.showOnHome).slice(0, 4),
    [categories],
  );

  // Featured offers lead with the best saving, so the shelf is worth opening
  // even before its popularity has been measured.
  const featuredOffers = useMemo(
    () =>
      [...offers]
        .sort((a, b) => offerSavingPercent(b) - offerSavingPercent(a))
        .slice(0, FEATURED_LIMIT),
    [offers],
  );

  const discoverBusinesses = useMemo(
    () =>
      [...businesses]
        .sort((a, b) => {
          if (a.is_featured !== b.is_featured) return a.is_featured ? -1 : 1;
          return b.gift_count - a.gift_count;
        })
        .slice(0, BUSINESS_LIMIT),
    [businesses],
  );

  function quickAdd(offer: Offer) {
    if (!user) {
      router.push('/(auth)/login');
      return;
    }
    setPickerOffer(offer);
  }

  // The quick-add control offers both: keep the card for the customer's wallet,
  // or gift it through one of their baskets.
  function addToWallet(offer: Offer) {
    setPickerOffer(null);
    router.push({
      pathname: '/(customer)/gift/[id]/design',
      params: { id: offer.id, intent: 'self' },
    });
  }

  function contributeTo(basketId: string) {
    const offer = pickerOffer;
    if (!offer) return;
    const amountMinor = offerStartingPriceMinor(offer);
    setPickerOffer(null);
    router.push({
      pathname: '/(customer)/basket/contribute',
      params: {
        basketId,
        items: JSON.stringify([{ offerId: offer.id, amountMinor }]),
      },
    });
  }

  function startNewBasket() {
    if (!user) {
      router.push('/(auth)/login');
      return;
    }
    const offer = pickerOffer;
    setPickerOffer(null);
    router.push({
      pathname: '/(customer)/basket/create',
      params: offer ? { preset: offer.id } : undefined,
    });
  }

  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  // Both shelves are two-up: a 4-across row made the merchant names unreadable.
  const gridCardWidth = Math.floor((windowWidth - spacing.gutter * 2 - spacing.sm) / 2);
  const offerCardWidth = Math.max(
    92,
    Math.floor(
      (windowWidth - spacing.gutter * 2 - spacing.sm * (OFFERS_PER_VIEW - 1)) / OFFERS_PER_VIEW,
    ),
  );

  // Only the shelves that belong to this page are rendered, so the marketplace
  // never appears twice and the admin still owns what Home shows.
  const sectionNodes: Partial<Record<HomeSectionKey, React.ReactNode>> = {
    activeBasket: activeBasket ? (
      <Pressable
        onPress={() => router.push(`/(customer)/basket/${activeBasket.id}`)}
        accessibilityRole="button"
        accessibilityLabel={activeBasket.name}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <Card tone="teal" style={styles.activeStrip}>
          <View style={styles.activeIcon}>
            <Gift size={22} color={colors.ink} />
          </View>
          <View style={styles.activeCopy}>
            <Text style={styles.activeLabel}>{t('discovery.fillingBasket')}</Text>
            <Text style={styles.activeTitle} numberOfLines={1}>
              {activeBasket.name}
            </Text>
            <Text style={styles.activeMeta}>
              {t('basket.cardsCount', { count: activeBasket.items.length })} ·{' '}
              {t('basket.peopleCount', { count: activeBasket.participants.length })}
            </Text>
          </View>
          <Money minor={basketTotal(activeBasket)} style={styles.activeAmount} />
        </Card>
      </Pressable>
    ) : null,
    heroCard: (
      <Card tone="lavender" style={styles.hero}>
        <View style={styles.heroRow}>
          <View style={styles.heroCopy}>
            <Badge label={t('discovery.heroBadge')} tone="primary" />
            <Text style={styles.heroTitle}>{t('discovery.heroTitle')}</Text>
            <Text style={styles.heroBody}>{t('discovery.heroBody')}</Text>
          </View>
          <View style={styles.heroArt}>
            <View style={styles.heroBlob} />
            <View style={styles.heroBoxBack} />
            <View style={styles.heroBoxFront}>
              <View style={styles.heroRibbonV} />
              <View style={styles.heroRibbonH} />
              <Wallet size={26} color={colors.ink} />
            </View>
            <View style={styles.heroSparkle}>
              <Heart size={16} color={colors.ink} />
            </View>
          </View>
        </View>
        {savedTotal > 0 ? (
          <View style={styles.heroSavings}>
            <Text style={styles.heroSavingsText}>
              {t('discovery.savedSoFar', { amount: formatMoney(savedTotal, lang) })}
            </Text>
          </View>
        ) : null}
        <View style={styles.heroActions}>
          <Button
            label={t('discovery.heroCta')}
            fullWidth={false}
            style={styles.heroButton}
            onPress={() => router.push('/(customer)/collection/trending')}
          />
          <Button
            label={t('discovery.heroSecondary')}
            variant="secondary"
            fullWidth={false}
            style={styles.heroButton}
            onPress={() => router.push('/(customer)/collection/popular')}
          />
        </View>
      </Card>
    ),
    giftingBand: (
      <GiftingBand
        onGiftIdeas={() => router.push('/(customer)/collection/birthday')}
        onGroupGift={() => router.push('/(customer)/(tabs)/baskets')}
      />
    ),
  };

  const orderedSections = sectionsForPage(config, 'home').map((section) => (
    <React.Fragment key={section.key}>{sectionNodes[section.key] ?? null}</React.Fragment>
  ));

  return (
    <>
      <Screen tabbed>
      <View style={styles.headerRow}>
        <View style={styles.headerCopy}>
          <Text style={styles.greetingTop}>{t('discovery.morning')}</Text>
          <Text style={styles.nameBig} numberOfLines={1}>
            {name ?? t('discovery.greetingGeneric')}
          </Text>
          <Text style={styles.tagline}>{t('discovery.tagline')}</Text>
        </View>
        <Pressable
          onPress={() => router.push(user ? '/(customer)/notifications' : '/(auth)/login')}
          accessibilityRole="button"
          accessibilityLabel={t('notifications.title')}
          style={styles.iconButton}
        >
          <Bell size={21} color={colors.ink} />
          {unread > 0 ? <View style={styles.unreadDot} /> : null}
        </Pressable>
        <Pressable
          onPress={() => router.push('/(customer)/(tabs)/profile')}
          accessibilityRole="button"
          accessibilityLabel={t('profile.title')}
        >
          <Avatar name={name ?? t('common.appName')} size={48} tone="pink" />
        </Pressable>
      </View>

      <SearchBar
        value=""
        onChangeText={() => undefined}
        onPress={() => router.push('/(customer)/search')}
        placeholder={t('discovery.searchPlaceholder')}
        accessibilityLabel={t('common.search')}
      />

      {user ? (
        <Pressable
          onPress={() => router.push('/(customer)/(tabs)/gifts')}
          accessibilityRole="button"
          accessibilityLabel={t('wallet.title')}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <View style={styles.wallet}>
            <View style={styles.walletIcon}>
              <Wallet size={24} color={colors.ink} strokeWidth={2} />
            </View>
            <View style={styles.walletCopy}>
              <Text style={styles.walletLabel}>{t('wallet.title')}</Text>
              <Text style={styles.walletMeta}>
                {t('discovery.productsInWallet', { count: walletReady.length })}
              </Text>
            </View>
            <View style={styles.walletAction}>
              <Text style={styles.walletActionText}>{t('discovery.viewAll')} →</Text>
            </View>
            {expiringSoon > 0 ? (
              <Text style={styles.walletExpiring}>
                {t('discovery.walletExpiring', { count: expiringSoon })}
              </Text>
            ) : null}
          </View>
        </Pressable>
      ) : null}

      <AnnouncementBanner announcement={config.controls.announcement} />

      {/* Home content sits on the cream canvas. */}
      <View style={styles.sheet}>
        {homeCategories.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.hScrollOuter}
            contentContainerStyle={styles.hScroll}
          >
            {homeCategories.map((category) => (
              <CategoryCircle
                key={category.slug}
                label={categoryLabel(
                  category,
                  i18n.language,
                  category.titleKey ? t(category.titleKey) : '',
                )}
                icon={category.icon}
                tone={category.tone}
                onPress={() => router.push(`/(customer)/category/${category.slug}`)}
              />
            ))}
            <Pressable
              onPress={() => router.push('/(customer)/categories')}
              accessibilityRole="button"
              accessibilityLabel={t('common.more')}
              style={({ pressed }) => [styles.moreWrap, pressed && styles.pressed]}
            >
              <View style={styles.moreCircle}>
                <Text style={styles.moreDots}>···</Text>
              </View>
              <Text style={styles.moreLabel}>{t('common.more')}</Text>
            </Pressable>
          </ScrollView>
        ) : null}

        {featuredOffers.length > 0 ? (
          <>
            <SectionHeader
              title={t('discovery.popularOffers')}
              actionLabel={t('common.seeAll')}
              onAction={() => router.push('/(customer)/collection/trending')}
              splash
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              style={styles.hScrollOuter}
              contentContainerStyle={styles.hScroll}
            >
              {featuredOffers.map((offer) => (
                <ProductTile
                  key={offer.id}
                  offer={offer}
                  width={offerCardWidth}
                  onPress={() => router.push(giftHref(offer) as never)}
                  onAdd={() => quickAdd(offer)}
                  addLabel={t('discovery.quickAdd')}
                />
              ))}
            </ScrollView>
          </>
        ) : null}

        {discoverBusinesses.length > 0 ? (
          <>
            <SectionHeader
              title={t('discovery.discoverBusinesses')}
              actionLabel={t('discovery.viewAll')}
              onAction={() => router.push('/(customer)/businesses')}
              splash
            />
            <View style={styles.grid}>
              {discoverBusinesses.map((business, index) => (
                <MerchantTile
                  key={business.id}
                  business={business}
                  index={index}
                  width={gridCardWidth}
                  onPress={() => pushOnce(businessHref(business))}
                />
              ))}
            </View>
          </>
        ) : null}

        {orderedSections}
      </View>
      </Screen>

      <BasketPickerModal
        visible={pickerOffer !== null}
        itemTitle={pickerOffer ? offerTitle(pickerOffer, i18n.language) : undefined}
        baskets={baskets}
        selectedId={activeBasket?.id ?? null}
        onClose={() => setPickerOffer(null)}
        onSelect={contributeTo}
        onCreateNew={startNewBasket}
        onAddToWallet={() => pickerOffer && addToWallet(pickerOffer)}
      />
    </>
  );
}

const styles = themedStyles(() => ({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerCopy: { flex: 1, gap: 2 },
  greetingTop: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.md,
    color: colors.textMuted,
  },
  nameBig: {
    fontFamily: fonts.extrabold,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -0.8,
    color: colors.text,
    textDecorationLine: 'underline',
    textDecorationColor: colors.gold,
  },
  tagline: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.md,
    color: colors.textMuted,
    marginTop: 4,
  },
  iconButton: {
    width: 46,
    height: 46,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.pink,
    borderWidth: 2,
    borderColor: colors.border,
  },
  // The compact forest-green wallet strip from the reference: label and
  // product count on the left, "View all" on the right, no large amount.
  wallet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 96,
    borderRadius: radii.xl,
    backgroundColor: colors.teal,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderWidth: 2,
    borderColor: colors.border,
  },
  walletIcon: {
    width: 52,
    height: 52,
    borderRadius: radii.md,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletCopy: { flex: 1, gap: 3 },
  walletLabel: {
    fontFamily: fonts.extrabold,
    fontSize: fontSizes.xxl,
    color: colors.ink,
    letterSpacing: -0.3,
  },
  walletMeta: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.sm,
    color: colors.ink,
    opacity: 0.8,
  },
  walletAction: { alignSelf: 'center' },
  walletActionText: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.sm,
    color: colors.ink,
    textDecorationLine: 'underline',
  },
  walletExpiring: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.xs,
    color: colors.ink,
    opacity: 0.75,
  },
  // Keep the home canvas on the cream background (no white sheet).
  sheet: {
    marginHorizontal: -spacing.gutter,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  moreWrap: { alignItems: 'center', width: 78, gap: spacing.xs },
  moreCircle: {
    width: 64,
    height: 64,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreDots: {
    fontFamily: fonts.extrabold,
    fontSize: 24,
    color: colors.ink,
    marginTop: -8,
  },
  moreLabel: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xs,
    color: colors.text,
    textAlign: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hScrollOuter: { marginHorizontal: -spacing.gutter },
  hScroll: { gap: spacing.sm, paddingHorizontal: spacing.gutter },
  activeStrip: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm + 2 },
  activeIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeCopy: { flex: 1, gap: 0 },
  activeLabel: { fontFamily: fonts.medium, fontSize: fontSizes.xs, color: colors.textMuted },
  activeTitle: { fontFamily: fonts.bold, fontSize: fontSizes.md, color: colors.text },
  activeMeta: { fontFamily: fonts.regular, fontSize: fontSizes.xs, color: colors.textMuted },
  activeAmount: { fontSize: fontSizes.md, color: colors.text },
  hero: { gap: spacing.md },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  heroCopy: { flex: 1, gap: spacing.xs },
  heroTitle: {
    fontFamily: fonts.extrabold,
    fontSize: fontSizes.xxl,
    color: colors.text,
    letterSpacing: -0.5,
  },
  heroBody: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
    lineHeight: 19,
  },
  heroArt: { width: 108, height: 112, alignItems: 'center', justifyContent: 'center' },
  heroBlob: {
    position: 'absolute',
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
    opacity: 0.9,
  },
  heroBoxBack: {
    position: 'absolute',
    width: 62,
    height: 54,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.pink,
    transform: [{ rotate: '-10deg' }, { translateX: -8 }, { translateY: 4 }],
  },
  heroBoxFront: {
    width: 68,
    height: 60,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '5deg' }],
    overflow: 'hidden',
  },
  heroRibbonV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 12,
    backgroundColor: colors.gold,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: colors.border,
  },
  heroRibbonH: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '40%',
    height: 12,
    backgroundColor: colors.gold,
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: colors.border,
  },
  heroSparkle: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroSavings: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },
  heroSavingsText: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xs,
    color: colors.text,
  },
  heroActions: { flexDirection: 'row', gap: spacing.sm },
  heroButton: { flex: 1 },
  pressed: { opacity: 0.9, transform: [{ translateY: 2 }] },
}));
