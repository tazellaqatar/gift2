import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/src/components/Badge';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { EmptyState } from '@/src/components/EmptyState';
import { FlowHeader } from '@/src/components/FlowHeader';
import { IconTile, type IconTileTone } from '@/src/components/IconTile';
import { Screen } from '@/src/components/Screen';
import { useAuth } from '@/src/lib/auth';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  PAGE_SIZE,
} from '@/src/lib/data';
import { notificationCopy } from '@/src/lib/notification-copy';
import {
  enablePushNotifications,
  getPushPermission,
  hasAnsweredPushPrompt,
  markPushPromptAnswered,
} from '@/src/lib/push';
import { useThemeRefresh } from '@/src/lib/theme';
import { formatDate } from '@/src/lib/time';
import type { AppNotification, NotificationKind } from '@/src/lib/types';
import { colors, fonts, fontSizes, spacing, themedStyles } from '@/src/theme';

const KIND_ICON: Record<NotificationKind, string> = {
  received: 'gift',
  transfer: 'gift',
  delivered: 'mail',
  due: 'send',
  opened: 'eye',
  redeemed: 'check',
  expiry: 'clock',
  promo: 'justBecause',
  support: 'message',
};

const KIND_TONE: Record<NotificationKind, IconTileTone> = {
  received: 'pink',
  transfer: 'pink',
  delivered: 'teal',
  due: 'pink',
  opened: 'lavender',
  redeemed: 'teal',
  expiry: 'gold',
  promo: 'lavender',
  support: 'teal',
};

export default function NotificationsScreen() {
  useThemeRefresh();
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  // The system permission prompt can only be asked once per install, so it is
  // requested here, with context, and only if this card has not been answered.
  const [showPushPrompt, setShowPushPrompt] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const rows = await listNotifications();
      setNotifications(rows);
      // A short page means there is nothing more to fetch. A full one might be
      // the whole history, but the next tap will simply come back empty.
      setHasMore(rows.length >= PAGE_SIZE.notifications);
    } catch {
      setNotifications([]);
      setHasMore(false);
    } finally {
      setLoading(false);
    }
  }, []);

  async function loadMore() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const rows = await listNotifications({ offset: notifications.length });
      setNotifications((current) => {
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...rows.filter((item) => !seen.has(item.id))];
      });
      setHasMore(rows.length >= PAGE_SIZE.notifications);
    } catch {
      // Keep the rows already on screen; the button remains for another try.
    } finally {
      setLoadingMore(false);
    }
  }

  // Reload every time the screen comes back, so a notification marked as read
  // elsewhere stays read.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    (async () => {
      const [permission, answered] = await Promise.all([
        getPushPermission(),
        hasAnsweredPushPrompt(),
      ]);
      if (active && permission === 'undetermined' && !answered) setShowPushPrompt(true);
    })();
    return () => {
      active = false;
    };
  }, [user?.id]);

  async function enablePush() {
    if (!user?.id) return;
    setPushBusy(true);
    try {
      await enablePushNotifications(user.id);
    } finally {
      setPushBusy(false);
      setShowPushPrompt(false);
    }
  }

  function laterPush() {
    setShowPushPrompt(false);
    void markPushPromptAnswered();
  }

  const unread = notifications.filter((item) => !item.read).length;

  async function markAllRead() {
    // Update straight away, then persist it in the background.
    setNotifications((items) => items.map((item) => ({ ...item, read: true })));
    try {
      await markAllNotificationsRead();
    } finally {
      load();
    }
  }

  async function open(item: AppNotification) {
    if (!item.read) {
      setNotifications((items) =>
        items.map((candidate) => (candidate.id === item.id ? { ...candidate, read: true } : candidate)),
      );
      try {
        await markNotificationRead(item.id);
      } catch {
        // Keep the optimistic state even if the write failed.
      }
    }
    router.push(`/(customer)/notifications/${item.id}`);
  }

  return (
    <Screen>
      <FlowHeader
        title={t('notifications.title')}
        subtitle={t('notifications.subtitle')}
        onBack={() => router.back()}
        splash
      />

      <View style={styles.actions}>
        {unread > 0 ? <Badge label={String(unread)} tone="danger" /> : <View />}
        <Button
          label={t('notifications.markAllRead')}
          variant="secondary"
          fullWidth={false}
          disabled={unread === 0}
          onPress={markAllRead}
        />
      </View>

      {showPushPrompt ? (
        <Card tone="lavender" style={styles.prompt}>
          <Text style={styles.promptTitle}>{t('notifications.pushPromptTitle')}</Text>
          <Text style={styles.promptBody}>{t('notifications.pushPromptBody')}</Text>
          <Button label={t('notifications.pushPromptEnable')} loading={pushBusy} onPress={enablePush} />
          <Button
            label={t('notifications.pushPromptLater')}
            variant="secondary"
            disabled={pushBusy}
            onPress={laterPush}
          />
        </Card>
      ) : null}

      {loading ? null : notifications.length === 0 ? (
        <EmptyState
          title={t('notifications.emptyTitle')}
          body={t('notifications.emptyBody')}
          icon="bell"
          tone="lavender"
        />
      ) : (
        <View style={styles.list}>
          {notifications.map((item) => {
            const copy = notificationCopy(item);
            const values = {
              name: item.name || t('notifications.someone'),
              ...(copy.bulk ? { count: item.count } : {}),
            };
            return (
              <Pressable
                key={item.id}
                onPress={() => open(item)}
                accessibilityRole="button"
                accessibilityLabel={t(copy.titleKey, values)}
                style={({ pressed }) => pressed && styles.pressed}
              >
                <Card tone={item.read ? 'surface' : 'teal'} style={styles.item}>
                  <IconTile
                    icon={KIND_ICON[item.kind] ?? 'bell'}
                    size={46}
                    tone={KIND_TONE[item.kind] ?? 'lavender'}
                  />
                  <View style={styles.copy}>
                    <Text style={styles.title}>{t(copy.titleKey, values)}</Text>
                    <Text style={styles.body} numberOfLines={2}>
                      {t(copy.bodyKey, values)}
                    </Text>
                    <Text style={styles.date}>
                      {formatDate(item.created_at, i18n.language)}
                    </Text>
                  </View>
                  {!item.read ? <View style={styles.dot} /> : null}
                </Card>
              </Pressable>
            );
          })}
          {hasMore ? (
            <Button
              label={t('notifications.viewMore')}
              variant="secondary"
              loading={loadingMore}
              onPress={loadMore}
            />
          ) : null}
        </View>
      )}
    </Screen>
  );
}

const styles = themedStyles(() => ({
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  prompt: { gap: spacing.sm },
  promptTitle: { fontFamily: fonts.bold, fontSize: fontSizes.md, color: colors.text },
  promptBody: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
    lineHeight: 18,
  },
  list: { gap: spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  copy: { flex: 1, gap: 1 },
  title: { fontFamily: fonts.bold, fontSize: fontSizes.md, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: fontSizes.sm, color: colors.textMuted, lineHeight: 18 },
  date: { fontFamily: fonts.medium, fontSize: fontSizes.xs, color: colors.textMuted },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.pink,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.88 },
}));
