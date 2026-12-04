// app/(customer)/(tabs)/index.tsx
// Home, built from the wallet-first blueprint: the wordmark, a good morning,
// the search bar, the wallet, circular categories, featured offers and the
// businesses around you. Everything for sale also lives on Explore; this page
// opens with what the customer already has.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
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
import { SplashText } from '@/src/components/SplashText';
import { Wordmark } from '@/src/components/Wordmark';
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
import { categoryPhoto } from '@/src/lib/category-art';
import { formatMoney } from '@/src/lib/money';
import { businessHref, giftHref, pushOnce } from '@/src/lib/navigation';
import { isSessionCard } from '@/src/lib/sessions';
import { countExpiringSoon } from '@/src/lib/wallet';
import { hasSeenTutorial } from '@/src/lib/tutorial';
import type { MarketplaceBusiness, Offer } from '@/src/lib/types';
import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '@/src/theme';

const FEATURED_LIMIT = 4;
const BUSINESS_LIMIT = 4;

export default function HomeScreen() {
  useThemeRefresh();
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { activeBasket, baskets } = useBaskets();
  const { usableCards, savedTotal, valueLeft } = useCards();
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
  const availableTotal = useMemo(
    () => walletReady.reduce((sum, card) => sum + valueLeft(card), 0),
    [valueLeft, walletReady],
  );
  const expiringSoon = useMemo(() => countExpiringSoon(walletReady), [walletReady]);

  const homeCategories = useMemo(
    () => categories.filter((row) => row.showOnHome).slice(0, 9),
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
        <Card tone="teal" quiet style={styles.activeStrip}>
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
      <Card tone="lavender" quiet style={styles.hero}>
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
        <View style={styles.wordmarkWrap}>
          <Wordmark />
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

      <View style={styles.greetingWrap}>
        <Text style={styles.greetingTop}>
          {name ? t('discovery.greeting', { name }) : t('discovery.morning')}
        </Text>
        <SplashText fontSize={fontSizes.xxl} wrapStyle={styles.tagline}>
          {t('discovery.tagline')}
        </SplashText>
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
          accessibilityLabel={t('gifts.title')}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Card tone="teal" quiet style={styles.wallet}>
            <View style={styles.walletRow}>
              <View style={styles.walletIcon}>
                <Wallet size={22} color={colors.ink} />
              </View>
              <View style={styles.walletCopy}>
                <Text style={styles.walletLabel}>{t('gifts.title')}</Text>
                <Money minor={availableTotal} style={styles.walletAmount} />
              </View>
              <View style={styles.walletAction}>
                <Text style={styles.walletActionText}>{t('discovery.viewAll')} →</Text>
              </View>
            </View>
            <View style={styles.walletFooter}>
              <Text style={styles.walletMeta}>
                {t('discovery.productsInWallet', { count: walletReady.length })}
              </Text>
              {expiringSoon > 0 ? (
                <Text style={styles.walletMeta}>
                  {t('discovery.walletExpiring', { count: expiringSoon })}
                </Text>
              ) : null}
            </View>
          </Card>
        </Pressable>
      ) : null}

      <AnnouncementBanner announcement={config.controls.announcement} />

      {homeCategories.length > 0 ? (
        <>
          <SectionHeader
            title={t('discovery.featuredCategories')}
            actionLabel={t('discovery.viewAll')}
            onAction={() => router.push('/(customer)/categories')}
            splash
          />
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
                photo={categoryPhoto(category.slug)}
                icon={category.icon}
                tone={category.tone}
                onPress={() => router.push(`/(customer)/category/${category.slug}`)}
              />
            ))}
          </ScrollView>
        </>
      ) : null}

      {featuredOffers.length > 0 ? (
        <>
          <SectionHeader
            title={t('discovery.featuredOffers')}
            actionLabel={t('discovery.viewAll')}
            onAction={() => router.push('/(customer)/collection/trending')}
            splash
          />
          <View style={styles.grid}>
            {featuredOffers.map((offer) => (
              <ProductTile
                key={offer.id}
                offer={offer}
                onPress={() => router.push(giftHref(offer) as never)}
                onAdd={() => quickAdd(offer)}
                addLabel={t('discovery.quickAdd')}
              />
            ))}
          </View>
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
                onPress={() => pushOnce(businessHref(business))}
              />
            ))}
          </View>
        </>
      ) : null}

      {orderedSections}
      </Screen>

      <BasketPickerModal
        visible={pickerOffer !== null}
        itemTitle={pickerOffer ? offerTitle(pickerOffer, i18n.language) : undefined}
        baskets={baskets}
        selectedId={activeBasket?.id ?? null}
        onClose={() => setPickerOffer(null)}
        onSelect={contributeTo}
        onCreateNew={startNewBasket}
      />
    </>
  );
}

const styles = themedStyles(() => ({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  wordmarkWrap: { flex: 1 },
  iconButton: {
    width: 46,
    height: 46,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderSoft,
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
    borderWidth: 1,
    borderColor: colors.surface,
  },
  greetingWrap: { gap: 0, marginTop: -spacing.xs },
  greetingTop: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.md,
    color: colors.textMuted,
  },
  tagline: { alignSelf: 'flex-start' },
  wallet: { gap: spacing.sm },
  walletRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  walletIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletCopy: { flex: 1, gap: 0 },
  walletLabel: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  walletAmount: { fontSize: fontSizes.xxl, color: colors.text },
  walletAction: {
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  walletActionText: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xs,
    color: colors.text,
  },
  walletFooter: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  walletMeta: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.xs,
    color: colors.text,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hScrollOuter: { marginHorizontal: -spacing.gutter },
  hScroll: { gap: spacing.sm, paddingHorizontal: spacing.gutter },
  activeStrip: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm + 2 },
  activeIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderSoft,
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
    borderWidth: 1,
    borderColor: colors.borderSoft,
    opacity: 0.9,
  },
  heroBoxBack: {
    position: 'absolute',
    width: 62,
    height: 54,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.pink,
    transform: [{ rotate: '-10deg' }, { translateX: -8 }, { translateY: 4 }],
  },
  heroBoxFront: {
    width: 68,
    height: 60,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderSoft,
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
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.borderSoft,
  },
  heroRibbonH: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '40%',
    height: 12,
    backgroundColor: colors.gold,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.borderSoft,
  },
  heroSparkle: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroSavings: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderSoft,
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
