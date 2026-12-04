import React, { useCallback, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Avatar } from '@/src/components/Avatar';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { GuestGate } from '@/src/components/GuestGate';
import { LanguageToggle } from '@/src/components/LanguageToggle';
import { ListRow } from '@/src/components/ListRow';
import { Screen } from '@/src/components/Screen';
import { useAuth } from '@/src/lib/auth';
import { countUnreadNotifications } from '@/src/lib/data';
import { useThemeRefresh } from '@/src/lib/theme';
import { getLegalBundle } from '@/src/legal';

import { colors, fonts, fontSizes, spacing, themedStyles } from '@/src/theme';

export default function ProfileScreen() {
  useThemeRefresh();
  const { t, i18n } = useTranslation();
  const legal = getLegalBundle(i18n.language === 'ar' ? 'ar' : 'en').ui;
  const { user, signOut } = useAuth();
  const [unread, setUnread] = useState(0);

  // The notification badge on the account list follows the same count as the
  // bell on Home, so the two never disagree.
  useFocusEffect(
    useCallback(() => {
      if (!user) {
        setUnread(0);
        return;
      }
      countUnreadNotifications()
        .then(setUnread)
        .catch(() => setUnread(0));
    }, [user]),
  );

  const name = (user?.user_metadata?.full_name as string | undefined) ?? t('common.appName');
  const email = user?.email ?? t('auth.demoHint');

  function confirmSignOut() {
    Alert.alert(t('profile.logoutTitle'), t('profile.logoutBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('profile.logout'),
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/(auth)/login');
        },
      },
    ]);
  }

  if (!user) {
    return <GuestGate tabbed title={t('guest.profileTitle')} body={t('guest.profileBody')} />;
  }

  return (
    <Screen tabbed>
      <View style={styles.headerRow}>
        <View style={styles.headerCopy}>
          <Text style={styles.title}>{t('profile.title')}</Text>
          <Text style={styles.subtitle}>{t('profile.subtitle')}</Text>
        </View>
        <LanguageToggle />
      </View>

      {/* The blueprint puts the person first: a centred picture, name, email. */}
      <View style={styles.identity}>
        <Avatar name={name} size={84} tone="pink" />
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.email} numberOfLines={1}>
          {email}
        </Text>
        <Button
          label={t('profile.editProfile')}
          variant="secondary"
          fullWidth={false}
          onPress={() => router.push('/(customer)/profile/edit')}
        />
      </View>

      <Card>
        <ListRow
          icon="wallet"
          tone="teal"
          title={t('profile.myWallet')}
          onPress={() => router.push('/(customer)/(tabs)/gifts')}
        />
        <ListRow
          icon="bell"
          tone="gold"
          title={t('profile.notifications')}
          value={unread > 0 ? String(unread) : undefined}
          onPress={() => router.push('/(customer)/notifications')}
        />
        <ListRow
          icon="users"
          tone="lavender"
          title={t('profile.recipients')}
          onPress={() => router.push('/(customer)/profile/recipients')}
        />
        <ListRow
          icon="mapPin"
          tone="pink"
          title={t('profile.addresses')}
          last
          onPress={() => router.push('/(customer)/profile/addresses')}
        />
      </Card>

      <Card>
        <ListRow
          icon="settings"
          tone="teal"
          title={t('profile.settings')}
          onPress={() => router.push('/(customer)/profile/preferences')}
        />
        <ListRow
          icon="globe"
          tone="lavender"
          title={t('profile.language')}
          value={i18n.language === 'ar' ? t('account.arabic') : t('account.english')}
          onPress={() => router.push('/(customer)/profile/language')}
        />
        <ListRow
          icon="lock"
          tone="sky"
          title={t('profile.security')}
          onPress={() => router.push('/(customer)/profile/security')}
        />
        <ListRow
          icon="shield"
          tone="teal"
          title={t('profile.privacy')}
          last
          onPress={() => router.push('/(customer)/profile/privacy')}
        />
      </Card>

      <Card>
        <ListRow
          icon="message"
          tone="gold"
          title={t('profile.support')}
          subtitle={t('support.subtitle')}
          onPress={() => router.push('/(customer)/support')}
        />
        <ListRow
          icon="file"
          tone="teal"
          title={legal.legalCentre}
          onPress={() => router.push('/(customer)/info/legal')}
        />
        <ListRow
          icon="justBecause"
          tone="lavender"
          title={t('profile.about')}
          last
          onPress={() => router.push('/(customer)/info/about')}
        />
      </Card>

      <Button label={t('profile.logout')} variant="secondary" onPress={confirmSignOut} />
      <Button
        label={t('profile.deleteAccount')}
        variant="danger"
        onPress={() => router.push('/(customer)/profile/delete')}
      />
    </Screen>
  );
}

const styles = themedStyles(() => ({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerCopy: { flex: 1, gap: 2 },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: fontSizes.xxl,
    color: colors.text,
    letterSpacing: -0.4,
  },
  subtitle: { fontFamily: fonts.regular, fontSize: fontSizes.sm, color: colors.textMuted },
  identity: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.sm },
  name: {
    fontFamily: fonts.extrabold,
    fontSize: fontSizes.xl,
    color: colors.text,
    marginTop: spacing.xs,
  },
  email: { fontFamily: fonts.regular, fontSize: fontSizes.sm, color: colors.textMuted },
  languageRow: { flexDirection: 'row', gap: spacing.sm },
  languageButton: { flex: 1 },
}));
