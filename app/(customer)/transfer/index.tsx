import React, { useCallback, useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Card } from '@/src/components/Card';
import { EmptyState } from '@/src/components/EmptyState';
import { FlowHeader } from '@/src/components/FlowHeader';
import { GiftSkeleton } from '@/src/components/Skeleton';
import { Glyph } from '@/src/components/Glyph';
import { IconTile } from '@/src/components/IconTile';
import { Money } from '@/src/components/Money';
import { Screen } from '@/src/components/Screen';
import { useCards } from '@/src/lib/cards';
import { isGiftWaiting } from '@/src/lib/delivery';
import { isSessionCard } from '@/src/lib/sessions';
import { formatDate } from '@/src/lib/time';
import type { GiftCard } from '@/src/lib/types';
import { useThemeRefresh } from '@/src/lib/theme';
import { colors, fonts, fontSizes, spacing, themedStyles } from '@/src/theme';

export default function TransferSelectScreen() {
  useThemeRefresh();
  const { t, i18n } = useTranslation();
  const { ready, ownerId, usableCards, canRedeem, valueLeft, sessionsLeft, reload } = useCards();

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const cards = useMemo(
    () =>
      usableCards.filter(
        (card) => ownerId && card.claimed_by === ownerId && !isGiftWaiting(card) && canRedeem(card),
      ),
    [usableCards, ownerId, canRedeem],
  );

  return (
    <Screen>
      <FlowHeader
        title={t('transfer.selectTitle')}
        subtitle={t('transfer.selectSubtitle')}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(customer)/(tabs)/gifts'))}
      />

      {!ready ? (
        <GiftSkeleton />
      ) : cards.length === 0 ? (
        <EmptyState
          title={t('transfer.selectEmptyTitle')}
          body={t('transfer.selectEmptyBody')}
          icon="gift"
          tone="lavender"
        />
      ) : (
        <View style={styles.list}>
          {cards.map((card) => (
            <TransferCardRow
              key={card.id}
              card={card}
              lang={lang}
              balance={valueLeft(card)}
              sessions={sessionsLeft(card)}
              onPress={() =>
                router.push({
                  pathname: '/(customer)/transfer/[id]',
                  params: { id: card.id },
                })
              }
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

function TransferCardRow({
  card,
  lang,
  balance,
  sessions,
  onPress,
}: {
  card: GiftCard;
  lang: 'en' | 'ar';
  balance: number;
  sessions: number;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const sessionCard = isSessionCard(card);
  const title = card.partner_name ?? card.vendor_name ?? card.offer_title ?? t('cards.details');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Card style={styles.card}>
        <IconTile
          icon={card.icon ?? 'gift'}
          imageUrl={card.image_url}
          size={48}
          tone="surface"
        />
        <View style={styles.copy}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {sessionCard ? (
            <Text style={styles.meta} numberOfLines={1}>
              {t('sessions.leftOf', {
                remaining: String(sessions),
                total: String(card.total_sessions ?? 1),
              })}
            </Text>
          ) : (
            <Money minor={balance} style={styles.balance} locale={lang} />
          )}
          <Text style={styles.expiry} numberOfLines={1}>
            {card.expires_at
              ? t('cards.expires', { date: formatDate(card.expires_at, lang) })
              : t('cards.noExpiry')}
          </Text>
        </View>
        <Glyph name="arrowRight" size={18} color={colors.textMuted} />
      </Card>
    </Pressable>
  );
}

const styles = themedStyles(() => ({
  list: { gap: spacing.sm },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  copy: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bold, fontSize: fontSizes.md, color: colors.text },
  balance: { fontSize: fontSizes.lg, color: colors.primaryDark },
  meta: { fontFamily: fonts.semibold, fontSize: fontSizes.md, color: colors.text },
  expiry: { fontFamily: fonts.regular, fontSize: fontSizes.xs, color: colors.textMuted },
  pressed: { opacity: 0.88 },
}));
