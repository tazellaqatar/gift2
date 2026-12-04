// app/(customer)/(tabs)/index.tsx
// The personal home.
//
// The marketplace has its own tab, so this page is only about what the customer
// already has: the wallet balance, the saving they have built up, their group
// gift if one is open, and the way to send a gift. Everything for sale lives on
// the Marketplace tab, so this page never reads like a shop.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Bell, Gift, Globe, Heart, Wallet } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { AnnouncementBanner } from '@/src/components/AnnouncementBanner';
import { Avatar } from '@/src/components/Avatar';
import { Badge } from '@/src/components/Badge';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { GiftingBand } from '@/src/components/DiscoveryCards';
import { Money } from '@/src/components/Money';
import { Screen } from '@/src/components/Screen';
import { SplashText } from '@/src/components/SplashText';
import { sectionsForPage, useAppConfig, type HomeSectionKey } from '@/src/lib/app-config';
import { useThemeRefresh } from '@/src/lib/theme';
import { countUnreadNotifications } from '@/src/lib/data';
import { basketTotal, useBaskets } from '@/src/lib/baskets';
import { useAuth } from '@/src/lib/auth';
import { useCards } from '@/src/lib/cards';
import { isGiftWaiting } from '@/src/lib/delivery';
import { isSessionCard } from '@/src/lib/sessions';
import { countExpiringSoon } from '@/src/lib/wallet';
import { hasSeenTutorial } from '@/src/lib/tutorial';
import { formatMoney } from '@/src/lib/money';
import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '@/src/theme';

export default function HomeScreen() {
  useThemeRefresh();
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { activeBasket } = useBaskets();
  const { usableCards, savedTotal, valueLeft } = useCards();
  const { config, refresh: refreshConfig } = useAppConfig();
  const [unread, setUnread] = useState(0);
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

  // Only the shelves that belong to this page are rendered, so the marketplace
  // never appears twice and this page stays short.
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
              {t('discovery.savedSoFar', { amount: formatMoney(savedTotal, i18n.language === 'ar' ? 'ar' : 'en') })}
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
    <Screen tabbed>
      <View style={styles.headerRow}>
        <View style={styles.greetingWrap}>
          <SplashText fontSize={fontSizes.xxl} style={styles.greeting}>
            {name ? t('discovery.greeting', { name }) : t('discovery.greetingGeneric')}
          </SplashText>
          <Text style={styles.subtitle}>{t('discovery.subtitle')}</Text>
        </View>
        <Pressable
          onPress={() => router.push('/(customer)/profile/language')}
          accessibilityRole="button"
          accessibilityLabel={t('profile.language')}
          style={styles.iconButton}
        >
          <Globe size={21} color={colors.ink} />
        </Pressable>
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

      {/* The wallet balance is the first thing on this page: a returning
          customer sees what they already have before anything else. */}
      {user ? (
        <Pressable
          onPress={() => router.push('/(customer)/(tabs)/gifts')}
          accessibilityRole="button"
          accessibilityLabel={t('gifts.title')}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Card tone="teal" style={styles.balanceStrip}>
            <View style={styles.balanceCopy}>
              <Text style={styles.balanceLabel}>{t('discovery.walletReadyTitle')}</Text>
              <Money minor={availableTotal} style={styles.balanceAmount} />
              {expiringSoon > 0 ? (
                <Text style={styles.balanceMeta}>
                  {t('discovery.walletExpiring', { count: expiringSoon })}
                </Text>
              ) : savedTotal > 0 ? (
                <Text style={styles.balanceMeta}>
                  {t('discovery.walletSaved')} · {formatMoney(savedTotal, i18n.language === 'ar' ? 'ar' : 'en')}
                </Text>
              ) : null}
            </View>
            <View style={styles.balanceAction}>
              <Wallet size={20} color={colors.ink} />
            </View>
          </Card>
        </Pressable>
      ) : null}

      <AnnouncementBanner announcement={config.controls.announcement} />

      {orderedSections}
    </Screen>
  );
}

const styles = themedStyles(() => ({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  greetingWrap: { flex: 1, gap: 2 },
  greeting: {
    fontFamily: fonts.extrabold,
    fontSize: fontSizes.xxl,
    color: colors.text,
    letterSpacing: -0.4,
  },
  subtitle: { fontFamily: fonts.regular, fontSize: fontSizes.sm, color: colors.textMuted },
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
    borderWidth: 1,
    borderColor: colors.border,
  },
  balanceStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  balanceCopy: { flex: 1, gap: 1 },
  balanceLabel: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.xs,
    color: colors.text,
  },
  balanceAmount: { fontSize: fontSizes.xxl, color: colors.text },
  balanceMeta: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xs,
    color: colors.text,
  },
  balanceAction: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
