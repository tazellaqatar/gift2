import React from 'react';
import { Alert, Platform, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Avatar } from '@/src/components/Avatar';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { GuestGate } from '@/src/components/GuestGate';
import { LanguageToggle } from '@/src/components/LanguageToggle';
import { ListRow } from '@/src/components/ListRow';
import { PageHeader } from '@/src/components/PageHeader';
import { Screen } from '@/src/components/Screen';
import { useAuth } from '@/src/lib/auth';
import { useThemeRefresh } from '@/src/lib/theme';
import { getLegalBundle } from '@/src/legal';
import { setLanguage, type Language } from '@/src/i18n';
import { colors, fonts, fontSizes, spacing, themedStyles } from '@/src/theme';

export default function ProfileScreen() {
  useThemeRefresh();
  const { t, i18n } = useTranslation();
  const legal = getLegalBundle(i18n.language === 'ar' ? 'ar' : 'en').ui;
  const { user, signOut, isDemo } = useAuth();

  const name = (user?.user_metadata?.full_name as string | undefined) ?? t('common.appName');
  const email = user?.email ?? t('auth.demoHint');

  async function changeLanguage(lang: Language) {
    await setLanguage(lang);
    if (Platform.OS !== 'web' && lang === 'ar') {
      Alert.alert(t('common.done'), t('account.rtlReloadHint'));
    }
  }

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
      <PageHeader
        title={t('profile.title')}
        subtitle={t('profile.subtitle')}
        right={<LanguageToggle />}
        splash
      />

      <Card tone="pink" style={styles.identity}>
        <View style={styles.identityRow}>
          <Avatar name={name} size={68} tone="lavender" />
          <View style={styles.identityCopy}>
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
            <Text style={styles.email} numberOfLines={1}>
              {email}
            </Text>
            {isDemo ? <Text style={styles.demo}>{t('auth.demoHint')}</Text> : null}
          </View>
        </View>
        <Button
          label={t('profile.editProfile')}
          variant="secondary"
          onPress={() => router.push('/(customer)/profile/edit')}
        />
      </Card>

      <Card>
        <ListRow
          icon="user"
          tone="teal"
          title={t('profile.personalInfo')}
          onPress={() => router.push('/(customer)/profile/personal')}
        />
        <ListRow
          icon="store"
          tone="gold"
          title={t('profile.favourites')}
          onPress={() => router.push('/(customer)/profile/favourites')}
        />
        <ListRow
          icon="users"
          tone="lavender"
          title={t('profile.recipients')}
          onPress={() => router.push('/(customer)/profile/recipients')}
        />
        <ListRow
          icon="location"
          tone="teal"
          title={t('profile.addresses')}
          last
          onPress={() => router.push('/(customer)/profile/addresses')}
        />
      </Card>

      <Card>
        <ListRow
          icon="globe"
          tone="lavender"
          title={t('profile.language')}
          value={i18n.language === 'ar' ? t('account.arabic') : t('account.english')}
          onPress={() => router.push('/(customer)/profile/language')}
        />
        <ListRow
          icon="settings"
          tone="teal"
          title={t('profile.preferences')}
          onPress={() => router.push('/(customer)/profile/preferences')}
        />
        <ListRow
          icon="settings"
          tone="pink"
          title={t('profile.notifications')}
          onPress={() => router.push('/(customer)/notifications/preferences')}
        />
        <ListRow
          icon="bell"
          tone="gold"
          title={t('profile.security')}
          onPress={() => router.push('/(customer)/profile/security')}
        />
        <ListRow
          icon="lock"
          tone="teal"
          title={t('profile.privacy')}
          last
          onPress={() => router.push('/(customer)/profile/privacy')}
        />
      </Card>

      <Card>
        <ListRow
          icon="gift"
          tone="sky"
          title={t('tutorial.howItWorks')}
          subtitle={t('tutorial.howItWorksBody')}
          onPress={() => router.push('/(customer)/tutorial')}
        />
        <ListRow
          icon="shield"
          tone="teal"
          title={t('profile.support')}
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
          onPress={() => router.push('/(customer)/info/about')}
        />
        <ListRow
          icon="message"
          tone="gold"
          title={t('profile.version')}
          value="1.0.0"
          last
          onPress={() => router.push('/(customer)/info/version')}
        />
      </Card>

      <View style={styles.languageRow}>
        <Button
          label={t('account.english')}
          variant={i18n.language === 'ar' ? 'secondary' : 'primary'}
          fullWidth={false}
          style={styles.languageButton}
          onPress={() => changeLanguage('en')}
        />
        <Button
          label={t('account.arabic')}
          variant={i18n.language === 'ar' ? 'primary' : 'secondary'}
          fullWidth={false}
          style={styles.languageButton}
          onPress={() => changeLanguage('ar')}
        />
      </View>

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
  identity: { gap: spacing.md },
  identityRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  identityCopy: { flex: 1, gap: 2 },
  name: {
    fontFamily: fonts.extrabold,
    fontSize: fontSizes.xl,
    color: colors.text,
  },
  email: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
  demo: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
  },
  languageRow: { flexDirection: 'row', gap: spacing.sm },
  languageButton: { flex: 1 },
}));
