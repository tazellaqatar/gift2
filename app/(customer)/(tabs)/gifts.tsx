import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import { MapPin, Wallet } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import type { BadgeTone } from '@/src/components/Badge';
import { Card } from '@/src/components/Card';
import { Chip } from '@/src/components/Chip';
import { EmptyState } from '@/src/components/EmptyState';
import { GiftCardVisual } from '@/src/components/GiftCardVisual';
import { GuestGate } from '@/src/components/GuestGate';
import { PageHeader } from '@/src/components/PageHeader';
import { Screen } from '@/src/components/Screen';
import { SectionHeader } from '@/src/components/SectionHeader';
import { Glyph } from '@/src/components/Glyph';
import { ShowMore, usePaged } from '@/src/components/ShowMore';
import { useCards } from '@/src/lib/cards';
import { useBaskets } from '@/src/lib/baskets';
import { isGiftWaiting } from '@/src/lib/delivery';
import { cardHref } from '@/src/lib/navigation';
import { listVendorLocations } from '@/src/lib/data';
import { cancelExpiryReminder, scheduleExpiryReminder } from '@/src/lib/push';
import { formatMoney } from '@/src/lib/money';
import { useAuth } from '@/src/lib/auth';
import { useThemeRefresh } from '@/src/lib/theme';
import { formatDate } from '@/src/lib/time';
import { isSessionCard } from '@/src/lib/sessions';
import {
  branchDistances,
  cardsExpiringSoon,
  expiryReminderAt,
  formatDistance,
  type GeoPoint,
} from '@/src/lib/wallet';
import type { BusinessLocation, GiftCard } from '@/src/lib/types';
import { CARD_STATUS_TONE } from '@/src/lib/status';
import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '@/src/theme';

type Filter = 'all' | 'active' | 'used' | 'expired';

// The blueprint's four wallet filters: everything, what can still be spent,
// what has been used up, and what lapsed before it was used.
const FILTERS: Filter[] = ['all', 'active', 'used', 'expired'];

const FILTER_LABEL: Record<Filter, string> = {
  all: 'wallet.all',
  active: 'wallet.active',
  used: 'wallet.usedFilter',
  expired: 'wallet.expired',
};

export default function GiftsScreen() {
  useThemeRefresh();
  const { t, i18n } = useTranslation();
  const {
    ready,
    ownerId,
    cards,
    receivedCards,
    sentCards,
    usableCards,
    entries,
    sessionsLeft,
    valueLeft,
    savedTotal,
    canRedeem,
    reload,
  } = useCards();
  const { claimedBaskets, reload: reloadBaskets } = useBaskets();
  const { user } = useAuth();
  const [filter, setFilter] = useState<Filter>('all');

  useFocusEffect(
    useCallback(() => {
      void reload();
      void reloadBaskets();
    }, [reload, reloadBaskets]),
  );

  const lang = i18n.language === 'ar' ? 'ar' : 'en';

  const usedCards = useMemo(
    () => cards.filter((card) => card.status === 'redeemed' || card.status === 'expired'),
    [cards],
  );

  // Every balance is listed, including the gifts that were sent, so the four
  // blueprint filters never hide a card the customer owns.
  const visible = useMemo(() => {
    if (filter === 'active') {
      return cards.filter(
        (card) =>
          card.status !== 'redeemed' && card.status !== 'expired' && card.status !== 'voided',
      );
    }
    if (filter === 'used') {
      return cards.filter((card) => card.status === 'redeemed');
    }
    if (filter === 'expired') {
      return cards.filter((card) => card.status === 'expired' || card.status === 'voided');
    }
    return cards;
  }, [cards, filter]);

  // Keep sent cards visible in the list for history; canRedeem() blocks them.
  const usable = useMemo(
    () =>
      visible.filter(
        (card) =>
          card.status !== 'redeemed' &&
          card.status !== 'expired' &&
          card.status !== 'voided',
      ),
    [visible],
  );
  const used = useMemo(
    () => visible.filter((card) => usedCards.some((entry) => entry.id === card.id)),
    [visible, usedCards],
  );

  // Envelope gift cards: received gift cards that have a cover (envelope).
  const receivedEnvelopes = useMemo(
    () => receivedCards.filter((card) => Boolean(card.gift_cover_id)),
    [receivedCards],
  );

  // Gifts bought for a future date are in the wallet but not spendable yet, so
  // they sit in their own section instead of counting as ready to use.
  const waitingGifts = useMemo(() => usable.filter((card) => isGiftWaiting(card)), [usable]);
  const readyGifts = useMemo(() => usable.filter((card) => !isGiftWaiting(card)), [usable]);
  const readyCount = usableCards.filter((card) => !isGiftWaiting(card)).length;
  const transferableCards = useMemo(
    () =>
      usableCards.filter(
        (card) => ownerId && card.claimed_by === ownerId && !isGiftWaiting(card) && canRedeem(card),
      ),
    [usableCards, ownerId, canRedeem],
  );
  const availableTotal = useMemo(
    () =>
      usableCards
        .filter((card) => !isGiftWaiting(card) && !isSessionCard(card))
        .reduce((sum, card) => sum + valueLeft(card), 0),
    [usableCards, valueLeft],
  );

  const waitingPage = usePaged(waitingGifts, 3);
  const usedPage = usePaged(used, 3);

  // Value that is about to go unused deserves its own shelf.
  const expiring = useMemo(() => cardsExpiringSoon(readyGifts), [readyGifts]);
  const expiringIds = useMemo(() => new Set(expiring.map((card) => card.id)), [expiring]);

  // Cards are grouped by the business that accepts them, so three coffee
  // bundles from the same café read as one balance instead of three cards.
  // Cards that are about to lapse appear only in the shelf above, and a kind
  // filter shows a plain list, so every chip changes what is actually shown.
  // A balance with no business name is still a balance, so it gets its own
  // heading at the end rather than being filed under a business name.
  const groups = useMemo(() => {
    if (filter !== 'all') return [];
    const byName = new Map<string, GiftCard[]>();
    for (const card of readyGifts) {
      if (expiringIds.has(card.id)) continue;
      const name = card.partner_name ?? card.vendor_name ?? card.offer_title ?? '';
      const rows = byName.get(name) ?? [];
      rows.push(card);
      byName.set(name, rows);
    }
    return [...byName.entries()]
      .map(([name, rows]) => ({
        key: name || 'other',
        name: name || t('wallet.otherBalances'),
        cards: rows,
      }))
      .sort((a, b) => Number(a.key === 'other') - Number(b.key === 'other'));
  }, [expiringIds, filter, readyGifts, t]);

  function renderCard(card: GiftCard) {
    const isWaiting = isGiftWaiting(card);
    return (
      <GiftCardVisual
        key={card.id}
        title={card.partner_name ?? card.vendor_name ?? card.offer_title ?? t('gift.detailsTitle')}
        icon={card.icon}
        logoUrl={card.image_url}
        tone={card.tone}
        amountMinor={sentCards.some((item) => item.id === card.id) ? undefined : valueLeft(card)}
        sessionsTotal={isSessionCard(card) ? card.total_sessions ?? 1 : undefined}
        sessionsRemaining={isSessionCard(card) ? sessionsLeft(card) : undefined}
        message={card.message ?? undefined}
        meta={
          isWaiting && card.scheduled_for
            ? t('wallet.scheduledFor', { date: formatDate(card.scheduled_for, lang) })
            : card.expires_at
              ? t('wallet.expiresOn', { date: formatDate(card.expires_at, lang) })
              : t('cards.noExpiry')
        }
        badge={
          sentCards.some((item) => item.id === card.id)
            ? { label: t('wallet.sent'), tone: 'primary' as BadgeTone }
            : isWaiting
              ? { label: t('wallet.scheduled'), tone: 'warning' as BadgeTone }
              : { label: t(`cards.${card.status}`), tone: CARD_STATUS_TONE[card.status] }
        }
        onPress={() =>
          router.push(
            cardHref({
              id: card.id,
              name: card.partner_name ?? card.vendor_name ?? card.offer_title,
            }) as never,
          )
        }
      />
    );
  }

  if (!user) {
    return <GuestGate tabbed title={t('guest.walletTitle')} body={t('guest.walletBody')} />;
  }

  return (
    <Screen tabbed>
      <PageHeader title={t('wallet.title')} subtitle={t('wallet.subtitle')} splash />

      {!ready ? (
        <ActivityIndicator color={colors.teal} style={styles.loader} />
      ) : (
        <>
          {/* The blueprint's wallet header: the total value and how many
              products sit behind it. */}
          <Card tone="teal" style={styles.totalCard}>
            <View style={styles.totalRow}>
              <View style={styles.totalCopy}>
                <Text style={styles.totalLabel}>{t('wallet.totalValue')}</Text>
                <Text style={styles.totalAmount}>{formatMoney(availableTotal, lang)}</Text>
                <Text style={styles.totalMeta}>
                  {t('wallet.acrossProducts', { count: usableCards.length })}
                </Text>
              </View>
              <Wallet size={36} color={colors.ink} />
            </View>
            {savedTotal > 0 ? (
              <View style={styles.savingsPill}>
                <Text style={styles.savingsPillText}>
                  {t('wallet.savedSoFar', { amount: formatMoney(savedTotal, lang) })}
                </Text>
              </View>
            ) : null}
            <View style={styles.summaryStats}>
              <View style={styles.stat}>
                <Text style={styles.statValue}>{readyCount}</Text>
                <Text style={styles.statLabel}>{t('wallet.toUse')}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Text style={styles.statValue}>{sentCards.length}</Text>
                <Text style={styles.statLabel}>{t('wallet.sent')}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Text style={styles.statValue}>{usedCards.length}</Text>
                <Text style={styles.statLabel}>{t('wallet.used')}</Text>
              </View>
            </View>
          </Card>

          {transferableCards.length > 0 ? (
            <Pressable
              onPress={() => router.push('/(customer)/transfer' as never)}
              accessibilityRole="button"
              accessibilityLabel={t('wallet.sendGift')}
              style={({ pressed }) => [styles.sendCta, pressed && styles.pressed]}
            >
              <View style={styles.sendCtaCopy}>
                <Text style={styles.sendCtaTitle}>{t('wallet.sendGift')}</Text>
                <Text style={styles.sendCtaBody}>{t('wallet.sendGiftBody')}</Text>
              </View>
              <Glyph name="arrowRight" size={18} color={colors.primaryDark} />
            </Pressable>
          ) : null}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filterScrollOuter}
            contentContainerStyle={styles.filterScroll}
          >
            {FILTERS.map((item) => (
              <Chip
                key={item}
                label={t(FILTER_LABEL[item])}
                active={item === filter}
                onPress={() => setFilter(item)}
              />
            ))}
          </ScrollView>

          {waitingGifts.length > 0 ? (
            <>
              <SectionHeader title={t('wallet.waitingSection')} splash />
              <View style={styles.list}>{waitingPage.visible.map(renderCard)}</View>
              {waitingPage.hasMore ? (
                <ShowMore expanded={waitingPage.expanded} onPress={waitingPage.toggle} />
              ) : null}
            </>
          ) : null}

          {expiring.length > 0 ? (
            <>
              <SectionHeader title={t('wallet.expiringSoon')} splash />
              <View style={styles.list}>
                {expiring.map((card) => (
                  <View key={card.id} style={styles.expiringItem}>
                    {renderCard(card)}
                    <ExpiringActions card={card} amountMinor={valueLeft(card)} />
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {groups.length > 0
            ? groups.map((group) => (
                <React.Fragment key={group.key}>
                  <SectionHeader title={group.name} splash />
                  <View style={styles.list}>{group.cards.map(renderCard)}</View>
                </React.Fragment>
              ))
            : filter !== 'all'
              ? <View style={styles.list}>{readyGifts.map(renderCard)}</View>
              : null}

          {used.length > 0 ? (
            <>
              <SectionHeader title={t('wallet.pastCards')} splash />
              <View style={styles.list}>{usedPage.visible.map(renderCard)}</View>
              {usedPage.hasMore ? (
                <ShowMore expanded={usedPage.expanded} onPress={usedPage.toggle} />
              ) : null}
            </>
          ) : null}

          {usable.length === 0 && used.length === 0 && receivedEnvelopes.length === 0 && claimedBaskets.length === 0 ? (
            <EmptyState
              title={t('wallet.emptyWalletTitle')}
              body={t('wallet.emptyWalletBody')}
              icon="gift"
              tone="teal"
            />
          ) : null}

          {(receivedEnvelopes.length > 0 || claimedBaskets.length > 0) ? (
            <>
              <SectionHeader title={t('wallet.envelopesAndBooks')} splash />
              <View style={styles.list}>
                {receivedEnvelopes.map((card) => (
                  <Pressable
                    key={card.id}
                    onPress={() => router.push(cardHref({ id: card.id, name: card.partner_name ?? card.vendor_name ?? card.offer_title }) as never)}
                    style={({ pressed }) => [styles.envelopeCard, pressed && { opacity: 0.85 }]}
                  >
                    <View style={styles.envelopeCardRow}>
                      <View style={styles.envelopeCardIcon}>
                        <Text style={styles.envelopeCardEmoji}>✉️</Text>
                      </View>
                      <View style={styles.envelopeCardInfo}>
                        <Text style={styles.envelopeCardTitle} numberOfLines={1}>
                          {card.offer_title ?? card.partner_name ?? card.vendor_name ?? t('gift.detailsTitle')}
                        </Text>
                        <Text style={styles.envelopeCardMeta} numberOfLines={1}>
                          {card.message ? card.message.slice(0, 40) + (card.message.length > 40 ? '…' : '') : t('wallet.sent')}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                ))}
                {claimedBaskets.map((basket) => (
                  <Pressable
                    key={basket.id}
                    onPress={() => router.push(`/(customer)/basket/${basket.id}` as never)}
                    style={({ pressed }) => [styles.envelopeCard, pressed && { opacity: 0.85 }]}
                  >
                    <View style={styles.envelopeCardRow}>
                      <View style={styles.envelopeCardIcon}>
                        <Text style={styles.envelopeCardEmoji}>📖</Text>
                      </View>
                      <View style={styles.envelopeCardInfo}>
                        <Text style={styles.envelopeCardTitle} numberOfLines={1}>
                          {basket.name}
                        </Text>
                        <Text style={styles.envelopeCardMeta} numberOfLines={1}>
                          {basket.recipient_name
                            ? t('basket.forRecipient', { name: basket.recipient_name })
                            : t('basket.completedLabel', { defaultValue: 'Sent' })}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}

          {entries.length > 0 ? (
            <>
              <SectionHeader
                title={t('wallet.transactionsTitle')}
                actionLabel={t('common.seeAll')}
                onAction={() => router.push('/(customer)/gifts/transactions')}
              />
              <Card style={styles.transactions}>
                <Text style={styles.transactionsText}>
                  {t('wallet.transactionsCount', { count: entries.length })}
                </Text>
              </Card>
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}

/**
 * The expiring shelf used to only list balances that were about to lapse. Each
 * card now carries the two actions that spend it: open the card where it is
 * accepted (with the business's branch and directions) and set a one-tap local
 * reminder before the value lapses. Redemption itself happens at the business,
 * so nothing here pretends the balance can be spent inside the app.
 */
function ExpiringActions({ card, amountMinor }: { card: GiftCard; amountMinor: number }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const [branches, setBranches] = useState<BusinessLocation[]>([]);
  const [origin, setOrigin] = useState<GeoPoint | null>(null);
  const [locationDenied, setLocationDenied] = useState(false);
  const [reminder, setReminder] = useState<'idle' | 'set' | 'blocked'>('idle');

  useEffect(() => {
    let active = true;
    if (!card.vendor_id) return undefined;
    listVendorLocations(card.vendor_id)
      .then((rows) => {
        if (active) setBranches(rows);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [card.vendor_id]);

  // Browsing the shelf must not raise a location prompt, so a branch is ranked
  // only when location was already allowed. Otherwise the shelf offers “find the
  // nearest branch”, which asks once and then ranks.
  useEffect(() => {
    let active = true;
    if (branches.length < 2) return undefined;
    Location.getForegroundPermissionsAsync()
      .then(({ granted }) => (granted && active ? Location.getLastKnownPositionAsync() : null))
      .then((position) => {
        if (!active || !position) return;
        setOrigin({ latitude: position.coords.latitude, longitude: position.coords.longitude });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [branches]);

  const nearest = useMemo(() => branchDistances(branches, origin)[0] ?? null, [branches, origin]);

  const name =
    card.partner_name ?? card.vendor_name ?? card.offer_title ?? t('gift.detailsTitle');
  const at = expiryReminderAt(card);
  const reminderLabel =
    reminder === 'set'
      ? t('wallet.reminderSet')
      : reminder === 'blocked'
        ? t('wallet.reminderBlocked')
        : t('wallet.remindMe');

  async function findNearest() {
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) {
        setLocationDenied(true);
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setOrigin({ latitude: position.coords.latitude, longitude: position.coords.longitude });
    } catch {
      setLocationDenied(true);
    }
  }

  async function openDirections(location: BusinessLocation) {
    const query = encodeURIComponent(location.address || location.area);
    const url =
      Platform.OS === 'ios'
        ? `https://maps.apple.com/?q=${query}`
        : `https://www.google.com/maps/search/?api=1&query=${query}`;
    try {
      await Linking.openURL(url);
    } catch {
      // Directions are optional; the branch line still shows the address.
    }
  }

  async function toggleReminder() {
    if (!at) return;
    if (reminder === 'set') {
      await cancelExpiryReminder(card.id);
      setReminder('idle');
      return;
    }
    const scheduled = await scheduleExpiryReminder({
      cardId: card.id,
      cardName: name,
      title: t('wallet.reminderTitle', { amount: formatMoney(amountMinor, lang), name }),
      body: t('wallet.reminderBody', {
        date: card.expires_at ? formatDate(card.expires_at, lang) : '',
      }),
      at,
    });
    setReminder(scheduled ? 'set' : 'blocked');
  }

  return (
    <Card style={styles.expiringActions}>
      <View style={styles.expiringRow}>
        <Text
          style={styles.expiringUse}
          numberOfLines={2}
          onPress={() => router.push(cardHref({ id: card.id, name }) as never)}
          accessibilityRole="button"
          accessibilityLabel={
            card.vendor_id ? t('wallet.useAt', { name }) : t('wallet.useCode')
          }
        >
          {card.vendor_id ? t('wallet.useAt', { name }) : t('wallet.useCode')}
        </Text>
        {at ? (
          <Chip
            label={reminderLabel}
            active={reminder === 'set'}
            onPress={() => void toggleReminder()}
          />
        ) : null}
      </View>
      {nearest ? (
        <View style={styles.expiringBranch}>
          <MapPin size={12} color={colors.textMuted} />
          <Text style={styles.expiringBranchText} numberOfLines={1}>
            {nearest.branch.area}
            {nearest.branch.address ? ` · ${nearest.branch.address}` : ''}
          </Text>
          {nearest.meters !== null ? (
            <Text style={styles.expiringDistance}>
              {t('wallet.kmAway', { km: formatDistance(nearest.meters) })}
            </Text>
          ) : origin === null && branches.length > 1 && !locationDenied ? (
            <Text style={styles.expiringDirections} onPress={() => void findNearest()}>
              {t('wallet.findNearest')}
            </Text>
          ) : null}
          <Text
            style={styles.expiringDirections}
            onPress={() => void openDirections(nearest.branch)}
          >
            {t('wallet.directions')} →
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

const styles = themedStyles(() => ({
  summaryAmount: {
    fontFamily: fonts.extrabold,
    fontSize: fontSizes.hero,
    color: colors.text,
  },
  totalCard: { gap: spacing.sm },
  sendCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.lavenderTint,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  sendCtaCopy: { flex: 1, gap: 2 },
  sendCtaTitle: { fontFamily: fonts.bold, fontSize: fontSizes.md, color: colors.text },
  sendCtaBody: { fontFamily: fonts.regular, fontSize: fontSizes.xs, color: colors.textMuted, lineHeight: 18 },
  pressed: { opacity: 0.88 },
  totalRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  totalCopy: { flex: 1, gap: 0 },
  totalLabel: { fontFamily: fonts.semibold, fontSize: fontSizes.sm, color: colors.text },
  totalAmount: {
    fontFamily: fonts.extrabold,
    fontSize: fontSizes.hero,
    color: colors.text,
  },
  totalMeta: { fontFamily: fonts.medium, fontSize: fontSizes.xs, color: colors.text },
  statTotal: { borderTopWidth: 1, borderTopColor: colors.borderSoft, paddingTop: spacing.sm },
  summaryFooter: { gap: spacing.sm },
  savingsPill: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.tealTint,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
  },
  savingsPillText: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xs,
    color: colors.text,
  },
  summaryStats: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    paddingTop: spacing.sm,
  },
  stat: { flex: 1, alignItems: 'center', gap: 1 },
  statValue: {
    fontFamily: fonts.extrabold,
    fontSize: fontSizes.lg,
    color: colors.text,
  },
  statLabel: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
  },
  statDivider: { width: 1, height: 28, backgroundColor: colors.borderSoft },
  filterScrollOuter: { marginHorizontal: -spacing.gutter },
  filterScroll: { gap: spacing.sm, paddingHorizontal: spacing.gutter },
  loader: { marginVertical: spacing.lg },
  list: { gap: spacing.sm },
  transactions: { gap: spacing.sm },
  transactionsText: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
  envelopeCard: { padding: spacing.sm },
  envelopeCardRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  envelopeCardIcon: {
    width: 44, height: 44, borderRadius: radii.md,
    backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center',
  },
  envelopeCardEmoji: { fontSize: 22 },
  envelopeCardInfo: { flex: 1, gap: 2 },
  envelopeCardTitle: { fontFamily: fonts.bold, fontSize: fontSizes.md, color: colors.text },
  envelopeCardMeta: { fontFamily: fonts.regular, fontSize: fontSizes.xs, color: colors.textMuted },
  expiringItem: { gap: spacing.xs },
  expiringActions: { gap: spacing.xs },
  expiringRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  expiringUse: {
    flex: 1,
    fontFamily: fonts.bold,
    fontSize: fontSizes.sm,
    color: colors.text,
    textDecorationLine: 'underline',
  },
  expiringBranch: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  expiringBranchText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
  },
  expiringDirections: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.xs,
    color: colors.tealDark,
  },
  expiringDistance: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
  },
}));
